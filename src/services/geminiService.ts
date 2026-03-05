import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";

const getAI = () => {
  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY or API_KEY is not set");
  return new GoogleGenAI({ apiKey });
};

export interface FacialAnalysis {
  gender: 'Male' | 'Female' | 'Non-binary';
  faceShape: string;
  faceProportions: {
    symmetry: string;
    foreheadHeight: string;
    jawlineType: string;
  };
  hairProfile: {
    texture: string;
    density: string;
    growthPattern: string;
    hairlineStructure: string;
    recommendedColors: string[];
  };
  beardProfile?: {
    density: string;
    growthPattern: string;
    recommendedStyles: string[];
  };
  skinProfile: {
    tone: string;
    undertone: string;
  };
  suitabilityScore: number;
  recommendations: {
    formal: Array<{ 
      name: string; 
      description: string; 
      reason: string; 
      maintenanceLevel: string;
      maintenanceSchedule: string;
      trendStatus: "Classic" | "Trending" | "Modern";
      visualPrompts: {
        front: string;
        side: string;
        back: string;
      };
    }>;
    informal: Array<{ 
      name: string; 
      description: string; 
      reason: string; 
      maintenanceLevel: string;
      maintenanceSchedule: string;
      trendStatus: "Classic" | "Trending" | "Modern";
      visualPrompts: {
        front: string;
        side: string;
        back: string;
      };
    }>;
  };
  groomingTips: string[];
  trendInsights: {
    globalTrend: string;
    regionalTrend: string;
    celebrityInspiration: string;
  };
}

export const analyzeFace = async (base64Image: string): Promise<FacialAnalysis> => {
  const ai = getAI();
  
  const prompt = `Perform a comprehensive facial, styling, and trend analysis on this person. 
  This analysis is unisex; provide recommendations appropriate for the detected gender and style preference.
  Use Google Search to find the absolute latest hairstyle and beauty trends for 2026, specifically for their detected face shape, hair type, and gender.
  
  Extract the following details:
  1. Detected Gender (Male, Female, or Non-binary)
  2. Face shape (Oval, Round, Square, etc.)
  3. Face proportions (Symmetry, forehead height, jawline type)
  4. Hair profile (Texture, density, growth pattern, hairline structure, skin-tone compatible hair colors)
  5. Beard profile (ONLY if a beard is present: density, growth pattern, recommended beard styles)
  6. Skin profile (Tone and undertone)
  7. Suitability score for their current look (0-100)
  8. 3 Formal and 3 Informal hairstyle/styling recommendations. For each, include:
     - Name of the style
     - Detailed description
     - Specific reason why it suits their face/hair/gender
     - Maintenance level (Low, Medium, High)
     - Maintenance schedule (e.g., "Trim every 3 weeks" or "Salon visit every 6 weeks")
     - Trend status (Classic, Trending, or Modern)
     - visualPrompts: An object containing three highly detailed, realistic prompts for generating high-fashion, photo-realistic portraits of a person with this style from different angles:
        - front: Front view.
        - side: Side profile view.
        - back: Back view.
       The prompts should match the user's facial features, skin tone, and detected gender.
  9. 5-7 personalized styling and grooming tips. For female subjects, prioritize advanced skincare routines, makeup color palettes that complement their undertone, and accessory suggestions.
  10. Trend insights: 
     - globalTrend: Current high-fashion trend (e.g., "Mob Wife Aesthetic", "Quiet Luxury").
     - regionalTrend: Popular trend in their specific demographic or city.
     - celebrityInspiration: A specific celebrity who recently rocked a similar look, with a brief note on why it worked for them.

  Return the result in strict JSON format.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Image.split(",")[1] || base64Image,
          },
        },
        { text: prompt },
      ],
    },
    config: {
      systemInstruction: "You are a world-class professional hair stylist, makeup artist, beauty expert, barber, and trend forecaster. Your goal is to provide highly accurate, personalized, and aesthetically pleasing style recommendations (hair, beard, makeup, skincare) based on deep facial geometry, hair characteristics, and real-time global fashion trends. You are inclusive and provide expert advice for all genders.",
      responseMimeType: "application/json",
      tools: [{ googleSearch: {} }],
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          gender: { type: Type.STRING, enum: ["Male", "Female", "Non-binary"] },
          faceShape: { type: Type.STRING },
          faceProportions: {
            type: Type.OBJECT,
            properties: {
              symmetry: { type: Type.STRING },
              foreheadHeight: { type: Type.STRING },
              jawlineType: { type: Type.STRING },
            },
            required: ["symmetry", "foreheadHeight", "jawlineType"],
          },
          hairProfile: {
            type: Type.OBJECT,
            properties: {
              texture: { type: Type.STRING },
              density: { type: Type.STRING },
              growthPattern: { type: Type.STRING },
              hairlineStructure: { type: Type.STRING },
              recommendedColors: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["texture", "density", "growthPattern", "hairlineStructure", "recommendedColors"],
          },
          beardProfile: {
            type: Type.OBJECT,
            properties: {
              density: { type: Type.STRING },
              growthPattern: { type: Type.STRING },
              recommendedStyles: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["density", "growthPattern", "recommendedStyles"],
          },
          skinProfile: {
            type: Type.OBJECT,
            properties: {
              tone: { type: Type.STRING },
              undertone: { type: Type.STRING },
            },
            required: ["tone", "undertone"],
          },
          suitabilityScore: { type: Type.NUMBER },
          recommendations: {
            type: Type.OBJECT,
            properties: {
              formal: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    maintenanceLevel: { type: Type.STRING },
                    maintenanceSchedule: { type: Type.STRING },
                    trendStatus: { type: Type.STRING, enum: ["Classic", "Trending", "Modern"] },
                    visualPrompts: {
                      type: Type.OBJECT,
                      properties: {
                        front: { type: Type.STRING },
                        side: { type: Type.STRING },
                        back: { type: Type.STRING },
                      },
                      required: ["front", "side", "back"],
                    },
                  },
                  required: ["name", "description", "reason", "maintenanceLevel", "maintenanceSchedule", "trendStatus", "visualPrompts"],
                },
              },
              informal: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    description: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    maintenanceLevel: { type: Type.STRING },
                    maintenanceSchedule: { type: Type.STRING },
                    trendStatus: { type: Type.STRING, enum: ["Classic", "Trending", "Modern"] },
                    visualPrompts: {
                      type: Type.OBJECT,
                      properties: {
                        front: { type: Type.STRING },
                        side: { type: Type.STRING },
                        back: { type: Type.STRING },
                      },
                      required: ["front", "side", "back"],
                    },
                  },
                  required: ["name", "description", "reason", "maintenanceLevel", "maintenanceSchedule", "trendStatus", "visualPrompts"],
                },
              },
            },
          },
          groomingTips: { type: Type.ARRAY, items: { type: Type.STRING } },
          trendInsights: {
            type: Type.OBJECT,
            properties: {
              globalTrend: { type: Type.STRING },
              regionalTrend: { type: Type.STRING },
              celebrityInspiration: { type: Type.STRING },
            },
            required: ["globalTrend", "regionalTrend", "celebrityInspiration"],
          },
        },
        required: ["gender", "faceShape", "faceProportions", "hairProfile", "skinProfile", "suitabilityScore", "recommendations", "groomingTips", "trendInsights"],
      },
    },
  });

  return JSON.parse(response.text || "{}");
};

export const generateStyleVisual = async (prompt: string, retries = 2): Promise<string> => {
  const ai = getAI();
  
  for (let i = 0; i <= retries; i++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-image",
        contents: {
          parts: [
            { text: `${prompt}. Ultra-realistic photography, high-end salon portfolio style, cinematic lighting, sharp focus, 8k resolution, professional grooming look, realistic skin texture and hair strands.` },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          }
        }
      });

      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    } catch (error: any) {
      const isQuotaError = error.message?.includes("quota") || error.message?.includes("429");
      
      if (isQuotaError && i < retries) {
        // More aggressive exponential backoff: 5s, 10s
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 5000));
        continue;
      }
      
      if (isQuotaError) {
        throw new Error("QUOTA_EXCEEDED");
      }
      throw error;
    }
  }

  throw new Error("No image generated");
};
