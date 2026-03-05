/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { generateStyleVisual } from './geminiService';

type QueueItem = {
  prompt: string;
  resolve: (url: string) => void;
  reject: (error: any) => void;
};

class ImageGenerationQueue {
  private queue: QueueItem[] = [];
  private isProcessing = false;
  public currentProcessingPrompt: string | null = null;
  public globalStatus: string | null = null;
  private listeners: (() => void)[] = [];

  subscribe(listener: () => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    this.listeners.forEach(l => l());
  }

  async add(prompt: string): Promise<string> {
    return new Promise((resolve, reject) => {
      this.queue.push({ prompt, resolve, reject });
      this.notify();
      this.process();
    });
  }

  private async process() {
    if (this.isProcessing || this.queue.length === 0) return;

    this.isProcessing = true;
    const item = this.queue.shift();
    this.currentProcessingPrompt = item?.prompt || null;
    this.globalStatus = null;
    this.notify();

    if (item) {
      try {
        // Add a significant buffer between requests to strictly respect rate limits
        await new Promise(resolve => setTimeout(resolve, 5000));
        const url = await generateStyleVisual(item.prompt);
        item.resolve(url);
      } catch (error: any) {
        if (error.message === "QUOTA_EXCEEDED") {
          // If we hit a quota limit, pause the entire queue for 30 seconds
          // and put the item back at the front of the queue
          this.queue.unshift(item);
          this.globalStatus = "Rate limit hit. Pausing for 30s...";
          this.notify();
          await new Promise(resolve => setTimeout(resolve, 30000));
          this.globalStatus = null;
          item.reject(error); // Still reject so the UI shows an error, but the queue will resume
        } else {
          item.reject(error);
        }
      } finally {
        this.isProcessing = false;
        this.currentProcessingPrompt = null;
        this.notify();
        // Process next item in queue
        this.process();
      }
    }
  }

  get length() {
    return this.queue.length;
  }

  isPromptInQueue(prompt: string) {
    return this.queue.some(item => item.prompt === prompt);
  }
}

export const imageQueue = new ImageGenerationQueue();
