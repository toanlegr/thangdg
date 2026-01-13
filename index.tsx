

import React, { useState, useCallback, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";
import { App as CapacitorApp } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';

// Import existing feature components
import { MediaAnalysis } from './MediaAnalysis';
import { ViolationCheck } from './ViolationCheck';
import { FashionStudio } from './FashionStudio';

// Import newly created component modules
import { IntroductionTab, FullScreenMessage, ModelSelectionPopup, ApiKeyPrompt } from './UIComponents';
import { PromptBuilder, ImagePromptBuilder, MultiPromptDisplay } from './PromptBuilders';
import { Advanced3DCameraControl } from './Advanced3DCameraControl';
import { MultiVideoDisplay } from './VideoComponents';

// --- TYPE DEFINITIONS ---
type ModelConfig = {
    text: string;
    image: string;
}

const extractLastFrame = (videoBlob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        video.src = URL.createObjectURL(videoBlob);
        video.muted = true;
        video.playsInline = true;

        video.onloadedmetadata = () => {
            video.currentTime = video.duration;
        };

        video.onseeked = () => {
            if (ctx) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                // Return base64 data without the prefix
                const base64 = canvas.toDataURL('image/jpeg').split(',')[1];
                URL.revokeObjectURL(video.src);
                resolve(base64);
            } else {
                URL.revokeObjectURL(video.src);
                reject(new Error('Canvas context is not available.'));
            }
        };
        
        video.onerror = (e) => {
            URL.revokeObjectURL(video.src);
            reject(new Error('Failed to load or seek video for frame extraction.'));
        };
    });
};


// FIX: Converted to React.FC to correctly handle the 'key' prop and resolve TypeScript errors.
type PromptAIOProps = {
    models: ModelConfig;
    modelPlan: string;
    resetKeySelection: () => void;
};
const PromptAIO: React.FC<PromptAIOProps> = ({ models, modelPlan, resetKeySelection }) => {
    const [activeSubTab, setActiveSubTab] = useState('mediaAnalysis');
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('AI đang phân tích...');
    const [error, setError] = useState<string | null>(null);
    const [builderResult, setBuilderResult] = useState<any>(null);

    const handleSubTabSwitch = (tab: string) => {
        setActiveSubTab(tab);
        setError(null);
        setBuilderResult(null);
    };

    const toBase64 = (file: File) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });

    const handleGenerate = async (settings: any) => {
        setIsLoading(true);
        setError(null);
        setBuilderResult(null);

        const MASTER_NEGATIVE_PROMPT = "(deformed, distorted, disfigured:1.3), poorly drawn, bad anatomy, wrong anatomy, extra limb, missing limb, floating limbs, (mutated hands and fingers:1.4), disconnected limbs, mutation, mutated, ugly, disgusting, blurry, amputation, watermark, signature, text, logo, plastic, fake, cgi, doll, airbrushed, oversaturated";
        
        try {
            const durationMatch = settings.description.match(/(\d+)\s*(s|giây)/);
            const duration = durationMatch ? parseInt(durationMatch[1], 10) : 0;
            
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            
            const safetySettings = [
                { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            ];

            const styleModeMap: { [key: string]: string } = {'DOI_THUONG': 'realistic photo, candid shot, natural look', 'DIEN_ANH': 'cinematic, film still, dramatic lighting, high contrast',};
            const cameraDeviceMap: { [key:string]: string } = {'PHONE': 'shot on smartphone, phone photography', 'CAMERA': 'shot on DSLR, professional photography, high resolution',};
            const videoStyleMap: { [key: string]: string } = {'Cinematic': 'cinematic, film look, epic, high contrast', 'Hyperrealistic': 'photorealistic, realistic style, natural human-like motion, candid real life footage', 'Anime': 'anime style, Ghibli style, vibrant colors', 'Fantasy': 'fantasy, magical, enchanted, epic fantasy art', 'Sci-Fi': 'sci-fi, futuristic, cyberpunk, neon lighting', 'Vintage': 'vintage, retro, 1980s film look, grainy',};
            const videoDeviceMap: { [key: string]: string } = {'DSLR': 'shot on DSLR camera', 'Cinema Camera': 'shot on cinema camera, Arri Alexa, Red camera', 'Drone': 'drone footage, aerial shot', 'Smartphone': 'shot on smartphone, handheld footage', 'GoPro': 'GoPro footage, action camera shot',};
            const angleMap: { [key: string]: string } = {'Eye-level': 'eye-level shot', 'Low angle': 'low angle shot, from below', 'High angle': 'high angle shot, from above', "Bird's-eye view": "bird's-eye view, top-down shot", 'Dutch angle': 'dutch angle, tilted frame',};
            
            const systemInstruction = `You are an expert AI prompt engineer. Your task is to translate a user's idea (in Vietnamese) and a set of technical commands into a detailed, high-quality English prompt suitable for an AI image or video generator. Your entire output must be in the specified format.`;

            const isTimelapse = !!settings.isTimelapse;

            if (isTimelapse) {
                setLoadingMessage('Đang tạo kịch bản timelapse...');
                const timelapseDuration = durationMatch ? parseInt(durationMatch[1], 10) : 6;
                const numScenes = Math.max(1, Math.ceil(timelapseDuration / 6));
                const sceneDuration = 6; // Each scene is a fixed 6s block for the template

                const negativeLockTerms: string[] = [];
                if (settings.locks?.outfit) negativeLockTerms.push('(changing outfit:2.5)');
                let finalNegativePrompt = MASTER_NEGATIVE_PROMPT;
                if (negativeLockTerms.length > 0) {
                    finalNegativePrompt += `, ${negativeLockTerms.join(', ')}`;
                }

                const timelapsePrompt = `### TASK: CREATE A PROFESSIONAL, MULTI-SCENE TIMELAPSE SCRIPT ###
**CONTEXT:** You are an expert AI director specializing in creating scripts for **multi-scene timelapse** videos. Your task is to adapt a user's idea into a structured, professional script.
**USER'S CORE IDEA (VIETNAMESE):** "${settings.description}"
**TOTAL DURATION:** ${timelapseDuration} seconds. This will be broken down into **${numScenes}** scene(s), each lasting ${sceneDuration} seconds.
**MANDATORY TECHNICAL COMMANDS (Apply to all scenes):**
- Style: ${settings.styles.style !== 'AUTO' ? videoStyleMap[settings.styles.style] : 'Realistic, photorealistic'}
- Camera: Static, locked-off camera.
- **CRITICAL DISTINCTION:** The final video must show a **time-compressed environmental transformation**, NOT just fast motion of a subject.

**PRIMARY TASK:**
1.  **Deconstruct the Idea:** Analyze the user's idea to identify the core transformation (e.g., building a house, decorating a room, a flower blooming).
2.  **Develop a Narrative Arc:** If there are multiple scenes, create a logical progression. For example, Scene 1: Demolition and cleaning. Scene 2: Construction. Scene 3: Decoration and finishing touches. The end of one scene should logically lead to the start of the next.
3.  **Generate Scene Prompts:** For EACH of the **${numScenes}** scenes, generate a detailed English prompt by filling in the following standardized template based on your narrative arc:

    ---
    **TEMPLATE FOR EACH SCENE:**
    A realistic ${sceneDuration}-second video showing the transformation of {this scene's specific background/subject}.

    0–0.5s: Wide establishing shot of the {worn-down, unfinished, or initial state} for this scene.
    0.5–${sceneDuration - 1}s: From 0:00.5, {workers/elements} appear immediately. In smooth moderate fast-motion (x5 speed), they {perform specific actions for this scene, e.g., 'clean, repair, and upgrade the environment'}.
    ${sceneDuration - 1}–${sceneDuration}s: The motion slows and settles into the {completed, high-end, or final state} for this scene, with warm, cinematic lighting.
    ---

4.  **Combine and Format:** Combine each scene's final positive prompt with the shared negative prompt: "${finalNegativePrompt}". The format must be: \`[Positive Prompt] --no [Negative Prompt]\`.
5.  **Translate:** Provide a high-quality Vietnamese translation for ONLY THE POSITIVE PART of each scene's prompt.

**REQUIRED OUTPUT (STRICTLY JSON FORMAT):**
{
  "isMultiPrompt": true,
  "PHÂN TÍCH KỊCH BẢN": "string (A brief summary in VIETNAMESE of the entire timelapse event.)",
  "GỢI Ý NỀN TẢNG PHÙ HỢP": "${settings.platform}",
  "prompts": [
    // Generate EXACTLY ${numScenes} objects in this array.
    {
      "FINAL PROMPT": "string (The final combined English prompt for Scene 1, using '--no' syntax.)",
      "PROMPT TIẾNG VIỆT": "string (The Vietnamese translation of ONLY THE POSITIVE PART of Scene 1's prompt.)"
    }
  ]
}`;
                const response = await ai.models.generateContent({ model: models.text, contents: timelapsePrompt, config: { safetySettings, systemInstruction } });
                let jsonString = response.text?.trim() ?? '';
                if (jsonString.startsWith('```json')) { jsonString = jsonString.slice(7, -3).trim(); } else if (jsonString.startsWith('```')) { jsonString = jsonString.slice(3, -3).trim(); }
                setBuilderResult(JSON.parse(jsonString));
                setIsLoading(false);
                return;
            }

            if (duration > 0 && (settings.platform === 'Veo3' || settings.platform === 'Grok' || settings.platform === 'Google Flow')) {
                setLoadingMessage('Đang tạo kịch bản phân cảnh...');
                const negativeLockTerms: string[] = [];
                if (settings.locks?.face) negativeLockTerms.push('(changing face:1.5)');
                if (settings.locks?.body) negativeLockTerms.push('(changing body shape:1.5)');
                if (settings.locks?.outfit) negativeLockTerms.push('(changing outfit:2.5), (different clothing:2.5), (new clothes:2.5), (altered attire:2.5), (wardrobe change:2.5), (new costume:2.5)');
                if (settings.locks?.cameraDistance) negativeLockTerms.push('(changing camera distance:1.5)');
                if (settings.locks?.zoom) negativeLockTerms.push('(zooming:1.5)');
                let finalNegativePrompt = MASTER_NEGATIVE_PROMPT;
                const dynamicNegativePrompt = negativeLockTerms.join(', ');
                if (dynamicNegativePrompt) finalNegativePrompt += `, ${dynamicNegativePrompt}`;
                
                const divisor = 6;
                const numScenes = Math.max(2, Math.floor(duration / divisor));
                
                const multiScenePromptTemplate = (isRef: boolean) => {
                  const context = isRef 
                    ? `**CONTEXT:** You are a professional video scriptwriter and prompt engineer. The user has provided a REFERENCE IMAGE which establishes the subject, their clothing, and the initial setting. This visual context is FIXED for the first scene and should be kept consistent throughout. The user wants to create a video with a total duration of approximately ${duration} seconds, which translates to ${numScenes} scenes.`
                    : `**CONTEXT:** You are a professional video scriptwriter and prompt engineer. A user wants to create a video with a total duration of approximately ${duration} seconds, targeting the "${settings.platform}" platform. Based on the platform's constraints, this translates to ${numScenes} scenes.`;
                  
                  const consistency = isRef
                    ? `- **SUBJECT & OUTFIT LOCK:** The subject's appearance and clothing from the reference image MUST remain identical across all scenes.\n- **BACKGROUND:** The background can change if the story requires it, but the first scene should ideally take place in the reference image's background unless the user's idea explicitly states otherwise.`
                    : `- **OUTFIT LOCK:** The subject's clothing MUST remain identical across all scenes. Your generated prompts must reflect this unwavering consistency.`;
                    
                  const scenePromptTask = isRef
                    ? `For each scene, write a detailed English positive prompt.
    -   **For Scene 1:** The prompt must be ACTION-ONLY. DO NOT describe the subject or setting from the reference image. Only describe the actions they take.
    -   **For Subsequent Scenes (2 onwards):** The prompts should describe the new actions and any changes in setting, while maintaining the subject's consistent appearance.`
                    : `For each of the ${numScenes} scenes, write a detailed and professional English positive prompt for an AI video generator. Each prompt should clearly describe the action, characters, setting, and camera work for that specific scene, while strictly adhering to all commands and consistency requirements.`;

                  return `### TASK: CREATE A PROFESSIONAL MULTI-SCENE VIDEO SCRIPT & PROMPTS ###
${context}
**USER'S CORE IDEA (VIETNAMESE):** "${settings.description}"
**MANDATORY TECHNICAL COMMANDS (Apply to ALL scenes):**
- Style: ${settings.styles.style !== 'AUTO' ? videoStyleMap[settings.styles.style] : 'Automatic based on context'}
- Device: ${settings.styles.device !== 'AUTO' ? videoDeviceMap[settings.styles.device] : 'Automatic based on context'}
- Angle: ${settings.styles.angle !== 'AUTO' ? angleMap[settings.styles.angle] : 'Automatic based on context'}
- Motion: ${settings.isSlowMo ? 'Incorporate slow motion' : 'Normal speed'}
**CRITICAL CONSISTENCY REQUIREMENTS:**
${consistency}
**PRIMARY TASK:**
1.  **Develop a Coherent Story:** Based on the user's idea, create a short narrative that can be broken down into ${numScenes} scenes, starting from the reference image if provided.
2.  **Scene-by-Scene Prompts:** ${scenePromptTask}
3.  **Combine with Negative Prompt:** Combine each scene's positive prompt with this shared negative prompt: "${finalNegativePrompt}". The final format must be: \`[Positive Prompt] --no [Negative Prompt]\`.
4.  **Translate to Vietnamese:** Provide a high-quality Vietnamese translation for ONLY THE POSITIVE PART of each scene's prompt.
**REQUIRED OUTPUT (STRICTLY JSON FORMAT):**
{
  "isMultiPrompt": true,
  "PHÂN TÍCH KỊCH BẢN": "string (A brief summary of the overall story you created for the video.)",
  "GỢI Ý NỀN TẢNG PHÙ HỢP": "${settings.platform}",
  "prompts": [
    // Generate EXACTLY ${numScenes} objects in this array.
    {
      "FINAL PROMPT": "string (The final combined English prompt for Scene 1 using the '--no' syntax.)",
      "PROMPT TIẾNG VIỆT": "string (The Vietnamese translation of ONLY THE POSITIVE PART of Scene 1's prompt.)"
    }
  ]
}`;
                };
                
                const scriptGenPrompt = multiScenePromptTemplate(!!settings.refFile);
                
                const scriptResponse = await ai.models.generateContent({ model: models.text, contents: scriptGenPrompt, config: { safetySettings, systemInstruction }});
                let scriptJsonString = scriptResponse.text?.trim() ?? '';
                if (scriptJsonString.startsWith('```json')) { scriptJsonString = scriptJsonString.slice(7, -3).trim(); } else if (scriptJsonString.startsWith('```')) { scriptJsonString = scriptJsonString.slice(3, -3).trim(); }
                const scriptData = JSON.parse(scriptJsonString);

                if (modelPlan === 'pro') {
                    const prompts = scriptData.prompts;
                    const videoUrls: string[] = [];
    
                    if (settings.platform === 'Veo3') { // Extend Video Logic
                        let previousOperation: any = null;
                        for (let i = 0; i < prompts.length; i++) {
                             setLoadingMessage(`Đang tạo phân cảnh ${i + 1} / ${prompts.length}...`);
                             const { 'FINAL PROMPT': fullPrompt } = prompts[i];
                             const positivePrompt = fullPrompt.split(' --no ')[0];
                             const payload: any = { model: 'veo-3.1-generate-preview', prompt: positivePrompt, config: { numberOfVideos: 1, resolution: '720p' } };
                             if (i === 0) {
                                 payload.config.aspectRatio = settings.aspectRatio;
                                 if (settings.refFile) payload.image = { imageBytes: await toBase64(settings.refFile), mimeType: settings.refFile.type };
                             } else if (previousOperation?.response?.generatedVideos?.[0]?.video) {
                                 payload.video = previousOperation.response.generatedVideos[0].video;
                                 payload.config.aspectRatio = payload.video.aspectRatio;
                             } else throw new Error(`Không tìm thấy video của phân cảnh trước (${i}) để tiếp tục.`);
                             
                             let operation = await ai.models.generateVideos(payload);
                             while (!operation.done) { await new Promise(resolve => setTimeout(resolve, 10000)); operation = await ai.operations.getVideosOperation({ operation }); }
                             if (operation.error) throw new Error(`Lỗi khi tạo phân cảnh ${i + 1}: ${operation.error.message}`);
                             previousOperation = operation;
                             const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
                             if (downloadLink) {
                                 const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
                                 if (!videoResponse.ok) throw new Error(`HTTP error! status: ${videoResponse.status}`);
                                 videoUrls.push(URL.createObjectURL(await videoResponse.blob()));
                             } else throw new Error(`Không thể lấy link tải về cho phân cảnh ${i + 1}.`);
                        }
                    } else { // Last Frame Logic for Grok/Google Flow
                        let lastFrameBase64: string | null = settings.refFile ? await toBase64(settings.refFile) : null;
                        for (let i = 0; i < prompts.length; i++) {
                            setLoadingMessage(`Đang tạo phân cảnh ${i + 1} / ${prompts.length}...`);
                            const { 'FINAL PROMPT': fullPrompt } = prompts[i];
                            const positivePrompt = fullPrompt.split(' --no ')[0];
                            const payload: any = { model: 'veo-3.1-fast-generate-preview', prompt: positivePrompt, config: { numberOfVideos: 1, resolution: '720p', aspectRatio: settings.aspectRatio }};
                            if (lastFrameBase64) payload.image = { imageBytes: lastFrameBase64, mimeType: 'image/jpeg' };
                            
                            let operation = await ai.models.generateVideos(payload);
                            while (!operation.done) { await new Promise(resolve => setTimeout(resolve, 10000)); operation = await ai.operations.getVideosOperation({ operation }); }
                            if (operation.error) throw new Error(`Lỗi khi tạo phân cảnh ${i + 1}: ${operation.error.message}`);
                            
                            const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
                            if (downloadLink) {
                                const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
                                if (!videoResponse.ok) throw new Error(`HTTP error! status: ${videoResponse.status}`);
                                const videoBlob = await videoResponse.blob();
                                videoUrls.push(URL.createObjectURL(videoBlob));
                                if (i < prompts.length - 1) {
                                    setLoadingMessage(`Đang trích xuất khung hình cuối cảnh ${i + 1}...`);
                                    lastFrameBase64 = await extractLastFrame(videoBlob);
                                }
                            } else throw new Error(`Không thể lấy link tải về cho phân cảnh ${i + 1}.`);
                        }
                    }
                    setBuilderResult({ isMultiVideo: true, videos: videoUrls, script: scriptData });
                } else {
                    setBuilderResult(scriptData);
                }
                
                setIsLoading(false);
                return;
            }

            // Fallback for non-video-gen platforms or single scenes
            if (duration > 0 && settings.locks) {
                const negativeLockTerms: string[] = [];
                if (settings.locks?.face) negativeLockTerms.push('(changing face:1.5)');
                if (settings.locks?.body) negativeLockTerms.push('(changing body shape:1.5)');
                if (settings.locks?.outfit) negativeLockTerms.push('(changing outfit:2.5), (different clothing:2.5), (new clothes:2.5), (altered attire:2.5), (wardrobe change:2.5), (new costume:2.5)');
                if (settings.locks?.cameraDistance) negativeLockTerms.push('(changing camera distance:1.5)');
                if (settings.locks?.zoom) negativeLockTerms.push('(zooming:1.5)');
                let finalNegativePrompt = MASTER_NEGATIVE_PROMPT;
                const dynamicNegativePrompt = negativeLockTerms.join(', ');
                if (dynamicNegativePrompt) finalNegativePrompt += `, ${dynamicNegativePrompt}`;

                const divisor = settings.platform === 'Grok' ? 6 : 8;
                const numScenes = Math.floor(duration / divisor);
                if (numScenes > 0) {
                     const multiScenePrompt = `### TASK: CREATE A PROFESSIONAL MULTI-SCENE VIDEO SCRIPT & PROMPTS ###

**CONTEXT:** You are a professional video scriptwriter and prompt engineer. A user wants to create a video with a total duration of approximately ${duration} seconds, targeting the "${settings.platform}" platform. Based on the platform's constraints, this translates to ${numScenes} scenes.

**USER'S CORE IDEA (VIETNAMESE):** "${settings.description}"

**MANDATORY TECHNICAL COMMANDS (Apply to ALL scenes):**
- Style: ${settings.styles.style !== 'AUTO' ? videoStyleMap[settings.styles.style] : 'Automatic based on context'}
- Device: ${settings.styles.device !== 'AUTO' ? videoDeviceMap[settings.styles.device] : 'Automatic based on context'}
- Angle: ${settings.styles.angle !== 'AUTO' ? angleMap[settings.styles.angle] : 'Automatic based on context'}
- Motion: ${settings.isSlowMo ? 'Incorporate slow motion' : 'Normal speed'}

**CRITICAL CONSISTENCY REQUIREMENTS:**
- **OUTFIT LOCK:** The subject's clothing MUST remain identical across all scenes. Your generated prompts must reflect this unwavering consistency.

**PRIMARY TASK:**
1.  **Develop a Coherent Story:** Based on the user's idea, create a short, compelling narrative or sequence of events that can be broken down into ${numScenes} scenes.
2.  **Scene-by-Scene Prompts:** For each of the ${numScenes} scenes, write a detailed and professional English positive prompt for an AI video generator. Each prompt should clearly describe the action, characters, setting, and camera work for that specific scene, while strictly adhering to all commands and consistency requirements.
3.  **Combine with Negative Prompt:** Combine each scene's positive prompt with this shared negative prompt: "${finalNegativePrompt}". The final format must be: \`[Positive Prompt] --no [Negative Prompt]\`.
4.  **Translate to Vietnamese:** Provide a high-quality Vietnamese translation for ONLY THE POSITIVE PART of each scene's prompt.

**REQUIRED OUTPUT (STRICTLY JSON FORMAT):**
{
  "isMultiPrompt": true,
  "PHÂN TÍCH KỊCH BẢN": "string (A brief summary of the overall story you created for the video.)",
  "GỢI Ý NỀN TẢNG PHÙ HỢP": "${settings.platform}",
  "prompts": [
    // Generate EXACTLY ${numScenes} objects in this array.
    {
      "FINAL PROMPT": "string (The final combined English prompt for Scene 1 using the '--no' syntax.)",
      "PROMPT TIẾNG VIỆT": "string (The Vietnamese translation of ONLY THE POSITIVE PART of Scene 1's prompt.)"
    }
  ]
}`;
                     const response = await ai.models.generateContent({ model: models.text, contents: multiScenePrompt, config: { safetySettings, systemInstruction }});
                     let jsonString = response.text ? response.text.trim() : '';
                     if (jsonString.startsWith('```json')) { jsonString = jsonString.slice(7, -3).trim(); } else if (jsonString.startsWith('```')) { jsonString = jsonString.slice(3, -3).trim(); }
                     setBuilderResult(JSON.parse(jsonString));
                     setIsLoading(false);
                     return;
                }
            }
            
            // Logic for single prompt (image or video)
            let technicalCommands: string[] = [];
            let dynamicNegativeTerms: string[] = [];

            if (settings.locks) { // Video builder
                const negativeLockTerms: string[] = [];
                if (settings.locks?.face) negativeLockTerms.push('(changing face:1.5)');
                if (settings.locks?.body) negativeLockTerms.push('(changing body shape:1.5)');
                if (settings.locks?.outfit) negativeLockTerms.push('(changing outfit:2.5), (different clothing:2.5), (new clothes:2.5), (altered attire:2.5), (wardrobe change:2.5), (new costume:2.5)');
                if (settings.locks?.cameraDistance) negativeLockTerms.push('(changing camera distance:1.5)');
                if (settings.locks?.zoom) negativeLockTerms.push('(zooming:1.5)');
                if (negativeLockTerms.length > 0) dynamicNegativeTerms.push(...negativeLockTerms);

                if (settings.styles.style !== 'AUTO') technicalCommands.push(videoStyleMap[settings.styles.style]);
                if (settings.styles.device !== 'AUTO') technicalCommands.push(videoDeviceMap[settings.styles.device]);
                if (settings.styles.angle !== 'AUTO') technicalCommands.push(angleMap[settings.styles.angle]);
                if (settings.isSlowMo) technicalCommands.push('slow motion');
            } else if (settings.styleMode) { // Image builder
                const cameraDistanceMap: { [key: string]: string } = {'CLOSE_UP': 'close-up shot', 'MEDIUM': 'medium shot', 'FULL': 'full shot'};
                
                if (settings.styleMode !== 'AUTO') {
                    technicalCommands.push(styleModeMap[settings.styleMode]);
                    if (settings.styleMode === 'DOI_THUONG') dynamicNegativeTerms.push('cinematic', 'dramatic lighting');
                    if (settings.styleMode === 'DIEN_ANH') dynamicNegativeTerms.push('candid shot', 'natural look');
                }
                if (settings.cameraDevice !== 'AUTO') {
                    technicalCommands.push(cameraDeviceMap[settings.cameraDevice]);
                    if (settings.cameraDevice === 'PHONE') dynamicNegativeTerms.push('DSLR', 'professional photography');
                    if (settings.cameraDevice === 'CAMERA') dynamicNegativeTerms.push('shot on smartphone');
                }
                if (settings.cameraAngle !== 'AUTO') {
                    technicalCommands.push(angleMap[settings.cameraAngle]);
                }
                if (settings.cameraDistance !== 'AUTO') {
                    technicalCommands.push(cameraDistanceMap[settings.cameraDistance as keyof typeof cameraDistanceMap]);
                    if (settings.cameraDistance === 'CLOSE_UP') dynamicNegativeTerms.push('medium shot', 'full shot');
                    if (settings.cameraDistance === 'MEDIUM') dynamicNegativeTerms.push('close-up shot', 'full shot');
                    if (settings.cameraDistance === 'FULL') dynamicNegativeTerms.push('close-up shot', 'medium shot');
                }
                if (settings.beautyFilter) {
                  technicalCommands.push(`beauty filter, flawless skin, perfect face`);
                  dynamicNegativeTerms.push('realistic skin texture', 'pores');
                }
                if (settings.evenLighting) {
                  technicalCommands.push(`soft even lighting, studio lighting`);
                  dynamicNegativeTerms.push('harsh shadows', 'dramatic lighting');
                }
            }

            let promptForModel = '';
            
            if (settings.refFile && settings.locks) {
                promptForModel = `### TASK: GENERATE **ONLY** THE ACTION/ANIMATION DESCRIPTION FOR A VIDEO ###

**CONTEXT:** You are an AI prompt engineer. You will receive a reference image. This image provides ALL visual context (the subject, their clothing, the background). This context is FIXED. You will also receive a user's idea in Vietnamese.

**YOUR SOLE TASK:**
Translate the user's Vietnamese idea into a concise English description of the **actions, movements, or emotions** that the subject in the reference image should perform.

**CRITICAL RULES (FAILURE TO FOLLOW WILL RESULT IN AN ERROR):**
1.  **ACTION ONLY:** Your output MUST ONLY contain the description of the movement or action.
2.  **NO VISUAL DESCRIPTIONS:** DO NOT describe the person (hair, face, etc.). DO NOT describe their clothing. DO NOT describe the background or environment.
3.  **NO TECHNICAL TERMS:** DO NOT include any photographic or cinematic terms like "photorealistic", "cinematic", "4k", "shot on DSLR", "handheld footage", etc. The system will add these automatically.
4.  **OUTPUT FORMAT:** Your output must be a single, plain English sentence or two describing the action.

**Example:**
- User's Idea: "cô gái nhìn xuống điện thoại rồi ngước lên cười bất ngờ" (the girl looks down at her phone then looks up with a surprised smile).
- **Correct Output:** The woman looks down at her smartphone, her face illuminated by the screen, then she looks up directly at the camera with a gentle, surprised smile.
- **Incorrect Output 1 (Describes visuals):** A young woman in a beige coat on a city street looks down at her phone...
- **Incorrect Output 2 (Includes technical terms):** Photorealistic footage of a woman looking down at her phone...

**USER'S IDEA (VIETNAMESE):** "${settings.description}"

**GENERATE THE ENGLISH ACTION-ONLY DESCRIPTION NOW:**`;
            } else {
                // Original logic for generating a full descriptive prompt (no reference image, or for the image builder)
                const technicalCommandsString = technicalCommands.length > 0 ? `\n\n**MANDATORY TECHNICAL COMMANDS:** ${technicalCommands.join(', ')}` : '';
                const positivePromptCore = `**USER'S CORE IDEA (VIETNAMESE):** "${settings.description}"`;
                promptForModel = `${positivePromptCore}${technicalCommandsString}\n\n**TASK:** Based on the user's idea and technical commands, write a detailed English POSITIVE prompt for the "${settings.platform}" AI generator. The prompt must be ONLY the positive part.`;
            }

            const contentParts: any[] = [{ text: promptForModel }];
            if (settings.refFile) {
                contentParts.unshift({ inlineData: { data: await toBase64(settings.refFile), mimeType: settings.refFile.type } });
            }
            const response = await ai.models.generateContent({ model: models.image, contents: { parts: contentParts }, config: { safetySettings, systemInstruction } });
            const firstCandidate = response.candidates?.[0];
            if (!firstCandidate?.content?.parts?.length) throw new Error(firstCandidate?.finishReason === 'SAFETY' || firstCandidate?.finishReason === 'IMAGE_SAFETY' ? "IMAGE_SAFETY" : response.promptFeedback?.blockReason === 'SAFETY' ? "SAFETY_BLOCK" : "EMPTY_RESPONSE");
            const newResult: { image: string | null, text: string } = { image: null, text: '' };
            let positivePrompt = '';
            for (const part of firstCandidate.content.parts) {
                if (part.inlineData) newResult.image = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                else if (part.text) positivePrompt += part.text;
            }
            
            if (settings.refFile && settings.locks) {
                const finalTechnicalCommands = technicalCommands.join(', ');
                if (finalTechnicalCommands) {
                    positivePrompt = `${finalTechnicalCommands}, ${positivePrompt.trim()}`;
                }
            }

            if (settings.aspectRatio && settings.aspectRatio !== 'AUTO') {
                positivePrompt = `${positivePrompt.trim()} --ar ${settings.aspectRatio}`;
            }

            const finalNegativePrompt = [MASTER_NEGATIVE_PROMPT, ...dynamicNegativeTerms].join(', ');
            newResult.text = `${positivePrompt.trim()} --no ${finalNegativePrompt}`;
            setBuilderResult(newResult);
        } catch (e: any) {
            console.error("Lỗi khi tạo prompt:", e);
            const errorMessage = e.message || '';
            const isPermissionError = errorMessage.includes("PERMISSION_DENIED") || errorMessage.includes("The caller does not have permission");

            if (isPermissionError) {
                if (modelPlan === 'pro') {
                    setError("Lỗi Quyền Truy Cập (Permission Denied). API Key bạn chọn không có quyền. Với gói Pro, nguyên nhân thường là dự án Google Cloud chưa bật thanh toán. Vui lòng chọn lại Key từ dự án đã cấu hình đúng.");
                    resetKeySelection();
                } else {
                    setError("Lỗi Quyền Truy Cập (Permission Denied). API Key của bạn không hợp lệ hoặc dự án Google Cloud chưa được cấu hình đúng (ví dụ: chưa bật Generative AI API). Vui lòng kiểm tra lại.");
                }
            } else if (modelPlan === 'pro' && (errorMessage.includes("Requested entity was not found") || errorMessage.includes("API key not valid"))) {
                setError("Lỗi Xác Thực API Key. Key bạn chọn không hợp lệ hoặc đã hết hạn. Vui lòng chọn lại Key.");
                resetKeySelection();
            } else if (errorMessage.includes("IMAGE_SAFETY")) {
                setError("AI đã từ chối ảnh do bộ lọc an toàn. Điều này đôi khi xảy ra với các tư thế hoặc bố cục phức tạp, ngay cả với nội dung an toàn. Gợi ý: Hãy thử crop (cắt) nhẹ ảnh gốc và tải lại.");
            } else if (errorMessage.includes("SAFETY_BLOCK")) {
                 setError("Yêu cầu bị chặn do vi phạm chính sách an toàn của Google AI.");
            } else if (e instanceof SyntaxError) {
                setError("Lỗi xử lý phản hồi từ AI. AI đã không trả về định dạng JSON hợp lệ. Vui lòng thử lại.");
            } else {
                setError(`Đã xảy ra lỗi: ${errorMessage}. Vui lòng thử lại.`);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const renderSubContent = () => {
        const isBuilderActive = activeSubTab === 'videoBuilder' || activeSubTab === 'imageBuilder';
        return (
            <>
                <div style={{ display: activeSubTab === 'mediaAnalysis' ? 'block' : 'none' }}>
                    <MediaAnalysis models={models} resetKeySelection={resetKeySelection} modelPlan={modelPlan} />
                </div>

                <div className="main-layout" style={{ display: isBuilderActive ? 'grid' : 'none' }}>
                    <div className="input-section">
                        <div style={{ display: activeSubTab === 'videoBuilder' ? 'block' : 'none' }}>
                            <PromptBuilder onGenerate={handleGenerate} isLoading={isLoading} />
                        </div>
                        <div style={{ display: activeSubTab === 'imageBuilder' ? 'block' : 'none' }}>
                            <ImagePromptBuilder onGenerate={handleGenerate} isLoading={isLoading} />
                        </div>
                    </div>
                    <div className="output-section">
                        <div className="card">
                            <h2>Kết Quả</h2>
                            {isLoading && <div className="output-placeholder"><span className="loader" />&nbsp;{loadingMessage}</div>}
                            {error && !isLoading && <div className="output-placeholder error">{error}</div>}
                            {builderResult && !isLoading && (
                                builderResult.isMultiVideo ? (
                                    <MultiVideoDisplay videoUrls={builderResult.videos} script={builderResult.script} />
                                ) : builderResult.isMultiPrompt ? (
                                    <MultiPromptDisplay data={builderResult} />
                                ) : (
                                    <div className="result-display-wrapper">
                                        <div className="result-section">
                                             <div className="result-header">
                                                <h3>Prompt Hoàn Chỉnh</h3>
                                                {builderResult.text &&
                                                    <button className="action-btn" onClick={() => navigator.clipboard.writeText(builderResult.text)} title="Sao chép">
                                                        📋
                                                    </button>
                                                }
                                            </div>
                                            {builderResult.image && <img src={builderResult.image} alt="Generated result" className="generated-view-image" style={{maxHeight: '400px', width: '100%', objectFit: 'contain', marginBottom: '1rem'}}/>}
                                            <div className="result-content">
                                                {builderResult.text}
                                            </div>
                                        </div>
                                    </div>
                                )
                            )}
                            {!isLoading && !error && !builderResult && <div className="output-placeholder">Kết quả sẽ hiển thị ở đây</div>}
                        </div>
                    </div>
                </div>
            </>
        );
    }


    return (
        <>
            <div className="sub-tabs">
                <button className={`sub-tab-button ${activeSubTab === 'mediaAnalysis' ? 'active' : ''}`} onClick={() => handleSubTabSwitch('mediaAnalysis')}>Media Analysis</button>
                <button className={`sub-tab-button ${activeSubTab === 'videoBuilder' ? 'active' : ''}`} onClick={() => handleSubTabSwitch('videoBuilder')}>Video Builder</button>
                <button className={`sub-tab-button ${activeSubTab === 'imageBuilder' ? 'active' : ''}`} onClick={() => handleSubTabSwitch('imageBuilder')}>Image Builder</button>
            </div>
            {renderSubContent()}
        </>
    );
};

// FIX: Converted to React.FC to correctly handle the 'key' prop and resolve TypeScript errors.
type AdvancedToolsProps = {
    onGenerateView: (file: File, prompt: string) => Promise<string | null>;
    error: string | null;
    setError: (error: string | null) => void;
    models: ModelConfig;
    resetKeySelection: () => void;
    modelPlan: string;
};
const AdvancedTools: React.FC<AdvancedToolsProps> = ({ onGenerateView, error, setError, models, resetKeySelection, modelPlan }) => {
    const [activeSubTab, setActiveSubTab] = useState('fashionStudio');

    const handleSubTabSwitch = (tab: string) => {
        setActiveSubTab(tab);
        setError(null);
    };

    const renderSubContent = () => {
        return (
            <>
                <div style={{ display: activeSubTab === '3dControl' ? 'block' : 'none' }}>
                    <div className="full-width-layout"><Advanced3DCameraControl onGenerateView={onGenerateView} error={error} setError={setError} /></div>
                </div>
                <div style={{ display: activeSubTab === 'fashionStudio' ? 'block' : 'none' }}>
                    <FashionStudio models={models} resetKeySelection={resetKeySelection} modelPlan={modelPlan} />
                </div>
            </>
        );
    };

    return (
        <>
            <div className="sub-tabs">
                <button className={`sub-tab-button ${activeSubTab === '3dControl' ? 'active' : ''}`} onClick={() => handleSubTabSwitch('3dControl')}>3D Control</button>
                <button className={`sub-tab-button ${activeSubTab === 'fashionStudio' ? 'active' : ''}`} onClick={() => handleSubTabSwitch('fashionStudio')}>Fashion Studio</button>
            </div>
            {renderSubContent()}
        </>
    );
};


const App = () => {
    const [activeTab, setActiveTab] = useState('introduction');
    const [error, setError] = useState<string | null>(null);
    
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [isConfigured, setIsConfigured] = useState(true);
    const [modelPlan, setModelPlan] = useState<string | null>(null);
    const [isKeySelected, setIsKeySelected] = useState(true);
    const [reloadKeys, setReloadKeys] = useState({ promptAIO: 0, advancedTools: 0, violationCheck: 0 });
    const [showReloadOptions, setShowReloadOptions] = useState(false);
    const reloadContainerRef = useRef<HTMLDivElement>(null);


    const activeTabRef = useRef(activeTab);
    activeTabRef.current = activeTab;
    
    const modelConfig = {
      free: { text: 'gemini-3-flash-preview', image: 'gemini-2.5-flash-image' },
      pro: { text: 'gemini-3-pro-preview', image: 'gemini-3-pro-image-preview' }
    };

    useEffect(() => {
        if (!process.env.API_KEY) {
            setIsConfigured(false);
            console.error("LỖI NGHIÊM TRỌNG: API_KEY không được cấu hình.");
        }
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); };
    }, []);
    
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (reloadContainerRef.current && !reloadContainerRef.current.contains(event.target as Node)) {
                setShowReloadOptions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    useEffect(() => {
        const checkKey = async () => {
            if (modelPlan === 'pro') {
                if ((window as any).aistudio && typeof (window as any).aistudio.hasSelectedApiKey === 'function') {
                    const hasKey = await (window as any).aistudio.hasSelectedApiKey();
                    setIsKeySelected(hasKey);
                } else {
                    setIsKeySelected(true); 
                }
            } else {
                setIsKeySelected(true);
            }
        };
        checkKey();
    }, [modelPlan]);

    useEffect(() => {
        const registerBackButtonListener = async () => {
            try {
                return await CapacitorApp.addListener('backButton', () => {
                    if (activeTabRef.current !== 'introduction') setActiveTab('introduction');
                    else CapacitorApp.exitApp();
                });
            } catch (e) { return null; }
        };
        let listenerHandle: PluginListenerHandle | null = null;
        registerBackButtonListener().then(handle => { listenerHandle = handle; });
        return () => { if (listenerHandle) listenerHandle.remove(); };
    }, []);

    const handleTabSwitch = (tab: string) => { setActiveTab(tab); setError(null); };
    const handleModelSelect = (plan: 'free' | 'pro') => { setModelPlan(plan); };
    const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.readAsDataURL(file); reader.onload = () => resolve((reader.result as string).split(',')[1]); reader.onerror = error => reject(error); });
    
    const resetKeySelection = useCallback(() => setIsKeySelected(false), []);

    const handleGoBackToPlanSelection = () => {
        setModelPlan(null);
    };

    const handleReloadClick = () => {
        setShowReloadOptions(prev => !prev);
    };

    const handleReloadTab = () => {
        if (activeTab === 'promptAIO' || activeTab === 'advancedTools' || activeTab === 'violationCheck') {
            setReloadKeys(prev => ({ ...prev, [activeTab]: prev[activeTab as keyof typeof prev] + 1 }));
        }
        setShowReloadOptions(false);
    };

    const handleReloadApp = () => {
        handleGoBackToPlanSelection();
        setShowReloadOptions(false);
    };

    const callGeminiForImageAndViewpoint = useCallback(async (file: File, prompt: string): Promise<string | null> => {
        if (!modelPlan) { setError("Vui lòng chọn một nền tảng AI trước."); return null; }
        setError(null);
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            const base64Data = await toBase64(file);
            const imagePart = { inlineData: { data: base64Data, mimeType: file.type } };
            const textPart = { text: prompt };
            const safetySettings = [ { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE }, { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE }, { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE }, { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE }, ];
            const currentModels = modelConfig[modelPlan as keyof typeof modelConfig];
            const systemInstruction = `You are an AI with an expertise in virtual 3D camera simulation and image rendering. Your task is to re-render a provided image from a new virtual camera position, as specified in the user's prompt.

Key objectives:
1.  **Preserve the Subject:** The identity and core features of the main subject must be maintained.
2.  **Preserve the Background:** The original background must be used in the final image.
3.  **Apply New Viewpoint:** The subject should be realistically depicted from the new angle and distance described in the prompt, with lighting and shadows adjusted to match the original background.
Your output must be only the final, rendered image.`;
            const response = await ai.models.generateContent({ model: currentModels.image, contents: { parts: [imagePart, textPart] }, config: { safetySettings, systemInstruction } });
            const firstCandidate = response.candidates?.[0];
            if (!firstCandidate) { if (response.promptFeedback?.blockReason === 'SAFETY') { setError("Yêu cầu bị chặn vì vi phạm chính sách an toàn (nội dung đầu vào)."); } else { setError("API không trả về bất kỳ kết quả nào."); } return null; }
            if (!firstCandidate.content?.parts?.length) { if (firstCandidate.finishReason === 'SAFETY' || firstCandidate.finishReason === 'IMAGE_SAFETY') { setError("AI đã từ chối ảnh do bộ lọc an toàn. Điều này đôi khi xảy ra với các tư thế hoặc bố cục phức tạp. Vui lòng thử lại với một ảnh khác hoặc điều chỉnh nhẹ ảnh gốc (ví dụ: crop ảnh) rồi tải lại."); } else { setError(`Quá trình tạo ảnh dừng lại vì lý do: ${firstCandidate.finishReason || 'Không xác định'}.`); } return null; }
            const imagePartFound = firstCandidate.content.parts.find(p => p.inlineData);
            if (!imagePartFound?.inlineData) { setError("Mô hình không tạo ra hình ảnh cho góc nhìn này."); return null; }
            return `data:${imagePartFound.inlineData.mimeType};base64,${imagePartFound.inlineData.data}`;
        } catch (e: any) {
            console.error("Lỗi khi tạo góc nhìn:", e);
            const errorMessage = e.message || '';
            const isPermissionError = errorMessage.includes("PERMISSION_DENIED") || errorMessage.includes("The caller does not have permission");

            if (isPermissionError) {
                if (modelPlan === 'pro') {
                    setError("Lỗi Quyền Truy Cập (Permission Denied). API Key bạn chọn không có quyền. Với gói Pro, nguyên nhân thường là dự án Google Cloud chưa bật thanh toán. Vui lòng chọn lại Key từ dự án đã cấu hình đúng.");
                    resetKeySelection();
                } else {
                    setError("Lỗi Quyền Truy Cập (Permission Denied). API Key của bạn không hợp lệ hoặc dự án Google Cloud chưa được cấu hình đúng (ví dụ: chưa bật Generative AI API). Vui lòng kiểm tra lại.");
                }
            } else if (modelPlan === 'pro' && (errorMessage.includes("Requested entity was not found") || errorMessage.includes("API key not valid"))) {
                setError("Lỗi Xác Thực API Key. Key bạn chọn không hợp lệ hoặc đã hết hạn. Vui lòng chọn lại Key.");
                resetKeySelection();
            } else {
                setError(`Đã xảy ra lỗi khi tạo góc nhìn mới: ${errorMessage}. Vui lòng thử lại.`);
            }
            return null;
        }
    }, [modelPlan, resetKeySelection]);

    const renderContent = () => {
        if (!modelPlan) return null;
        const currentModels = modelConfig[modelPlan as keyof typeof modelConfig];
        return (
            <>
                <div style={{ display: activeTab === 'introduction' ? 'block' : 'none' }}>
                    <IntroductionTab onStart={() => handleTabSwitch('promptAIO')} />
                </div>
                <div style={{ display: activeTab === 'promptAIO' ? 'block' : 'none' }}>
                    <PromptAIO key={reloadKeys.promptAIO} models={currentModels} modelPlan={modelPlan} resetKeySelection={resetKeySelection} />
                </div>
                <div style={{ display: activeTab === 'advancedTools' ? 'block' : 'none' }}>
                    <AdvancedTools key={reloadKeys.advancedTools} onGenerateView={callGeminiForImageAndViewpoint} error={error} setError={setError} models={currentModels} resetKeySelection={resetKeySelection} modelPlan={modelPlan} />
                </div>
                <div style={{ display: activeTab === 'violationCheck' ? 'block' : 'none' }}>
                    <ViolationCheck key={reloadKeys.violationCheck} models={currentModels} resetKeySelection={resetKeySelection} modelPlan={modelPlan} />
                </div>
            </>
        );
    };

    if (!isConfigured) return <FullScreenMessage title="Lỗi Cấu Hình" message="Không tìm thấy API Key. Liên hệ nhà phát triển." icon={<svg><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15v-2h2v2h-2zm0-4v-6h2v6h-2z"/></svg>} />;
    if (!isOnline) return <FullScreenMessage title="Bạn đang Offline" message="Vui lòng kiểm tra kết nối Internet." icon={<svg><path d="M0 0h24v24H0z" fill="none"/><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM17 17H7v-2h10v2zm-5-4H7v-2h5v2z"/></svg>} />;
    if (!modelPlan) return <ModelSelectionPopup onSelect={handleModelSelect} />;
    if (modelPlan === 'pro' && !isKeySelected) return <ApiKeyPrompt onSelectKey={() => { (window as any).aistudio.openSelectKey().then(() => setIsKeySelected(true)); }} onGoBack={handleGoBackToPlanSelection} />;

    return (
      <>
        <header className="app-header">
            <h1>AIO Tool AI Pro</h1>
        </header>
        <main className="container">
            <div className="content-header">
                <div className="tabs">
                    <button className={`tab-button ${activeTab === 'introduction' ? 'active' : ''}`} onClick={() => handleTabSwitch('introduction')}>Giới Thiệu</button>
                    <button className={`tab-button ${activeTab === 'promptAIO' ? 'active' : ''}`} onClick={() => handleTabSwitch('promptAIO')}>Prompt Studio</button>
                    <button className={`tab-button ${activeTab === 'advancedTools' ? 'active' : ''}`} onClick={() => handleTabSwitch('advancedTools')}>Advanced Tools</button>
                    <button className={`tab-button ${activeTab === 'violationCheck' ? 'active' : ''}`} onClick={() => handleTabSwitch('violationCheck')}>Violation Check</button>
                </div>
                {activeTab !== 'introduction' && (
                  <div className="reload-container" ref={reloadContainerRef}>
                    <button onClick={handleReloadClick} className="reload-btn" title="Tùy chọn làm mới">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0011.664 0l3.181-3.183m-3.181-4.991v4.99" />
                      </svg>
                    </button>
                    {showReloadOptions && (
                        <div className="reload-dropdown">
                            <button onClick={handleReloadTab}>Làm mới Tab</button>
                            <button onClick={handleReloadApp}>Về trang chủ</button>
                        </div>
                    )}
                  </div>
                )}
            </div>
            {renderContent()}
        </main>
      </>
    );
};

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);
