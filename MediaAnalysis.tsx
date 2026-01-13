
import React, { useState, useCallback, useEffect, useRef, ChangeEvent, DragEvent } from 'react';
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";

type ModelConfig = {
    text: string;
    image: string;
}

// --- HELPER for rendering structured content ---
const renderContentValue = (value: any): React.ReactNode => {
    if (typeof value === 'string') {
        return value;
    }
    
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        return (
            <div className="structured-content">
                {Object.entries(value).map(([subKey, subValue]) => (
                    <div key={subKey}>
                        <strong className="structured-content-key">{subKey}:</strong>
                        <div className="structured-content-value">
                            {renderContentValue(subValue)}
                        </div>
                    </div>
                ))}
            </div>
        );
    }
    
    if (Array.isArray(value)) {
        return (
            <ul style={{paddingLeft: '1.5rem', margin: 0}}>
                {value.map((item, index) => (
                    <li key={index}>{renderContentValue(item)}</li>
                ))}
            </ul>
        );
    }

    return String(value ?? '');
};

// --- HELPER for getting video duration ---
const getVideoDuration = (videoFile: File): Promise<number> => {
    return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.src = URL.createObjectURL(videoFile);

        video.onloadedmetadata = () => {
            URL.revokeObjectURL(video.src);
            resolve(video.duration);
        };
        video.onerror = (e) => {
            URL.revokeObjectURL(video.src);
            reject(new Error("Error loading video metadata."));
        };
    });
};


// --- HELPER for video frame extraction ---
const extractFrames = (videoFile: File, framesToExtract: number): Promise<string[]> => {
    return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const frames: string[] = [];

        video.preload = 'metadata';
        video.src = URL.createObjectURL(videoFile);
        video.muted = true;
        video.playsInline = true;

        video.onloadedmetadata = async () => {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const duration = video.duration;
            const interval = duration > 0 ? duration / framesToExtract : 0;

            const captureFrame = (time: number): Promise<void> => {
                return new Promise((resolveFrame, rejectFrame) => {
                    video.currentTime = time;
                    video.onseeked = () => {
                        if (ctx) {
                            ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
                            const base64 = canvas.toDataURL('image/jpeg').split(',')[1];
                            frames.push(base64);
                        }
                        resolveFrame();
                    };
                    video.onerror = (e) => rejectFrame(new Error("Error during video seek operation."));
                });
            };

            try {
                // Ensure we capture frames including the last one
                for (let i = 0; i < framesToExtract; i++) {
                    const time = Math.min(i * interval, duration);
                     await captureFrame(time);
                }
                URL.revokeObjectURL(video.src);
                resolve(frames);
            } catch(error) {
                 URL.revokeObjectURL(video.src);
                 reject(error);
            }
        };

        video.onerror = (e) => {
            URL.revokeObjectURL(video.src);
            reject(new Error("Error loading video file for frame extraction."));
        };
    });
};


// --- CHILD COMPONENTS ---

type ResultDisplayProps = {
    data: any;
    onCopy: (text: string) => void;
    onUpdate: (key: string, value: string) => void;
    isSyncing?: boolean;
};

const ResultDisplay = ({ data, onCopy, onUpdate, isSyncing }: ResultDisplayProps) => {
    const [editingKey, setEditingKey] = useState<string | null>(null);
    const [editText, setEditText] = useState('');
    const [activeTab, setActiveTab] = useState(0);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (editingKey && textareaRef.current) {
            const textarea = textareaRef.current;
            textarea.focus();
            textarea.style.height = 'auto';
            textarea.style.height = `${textarea.scrollHeight}px`;
        }
    }, [editingKey]);
    
    useEffect(() => {
      setActiveTab(0);
    }, [data]);

    const handleStartEdit = (key: string, currentValue: string) => {
        setEditingKey(key);
        setEditText(currentValue);
    };

    const handleCancelEdit = () => {
        setEditingKey(null);
        setEditText('');
    };

    const handleSaveEdit = () => {
        if (editingKey) {
            onUpdate(editingKey, editText);
        }
        handleCancelEdit();
    };

    const handleTextareaChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
        setEditText(e.target.value);
        e.target.style.height = 'auto';
        e.target.style.height = `${e.target.scrollHeight}px`;
    }

    if (data.isMultiPrompt && data.prompts) {
      const activePromptData = data.prompts[activeTab];
      return (
          <div className="result-display-wrapper">
              {Object.entries(data).map(([key, value]) => {
                  if (key === 'id' || key === '_preview' || !value || key === 'isMultiPrompt' || key === 'prompts') return null;
                  return (
                      <div key={key} className="result-section">
                          <div className="result-header"><h3>{key}</h3><button className="action-btn" onClick={() => onCopy(value as string)} title="Sao chép">📋</button></div>
                          <div className="result-content">{renderContentValue(value)}</div>
                      </div>
                  );
              })}
              <div className="result-section">
                <div className="result-header">
                    <h3>FINAL PROMPTS</h3>
                </div>
                <div className="tabs" style={{marginBottom: '1rem', borderBottom: 'none'}}>
                    {data.prompts.map((p: any, index: number) => (
                        <button key={index} className={`tab-button ${activeTab === index ? 'active' : ''}`} onClick={() => setActiveTab(index)} style={{fontSize: '0.9rem', padding: '0.5rem 1rem'}}>
                            Phân cảnh {index + 1}
                        </button>
                    ))}
                </div>
                {activePromptData && (
                  <div className="prompt-tab-content">
                    {Object.entries(activePromptData).map(([key, value]) => (
                        <div key={key} style={{marginBottom: '1rem'}}>
                           <div className="result-header" style={{border: 'none', paddingBottom: '0.5rem', marginBottom: '0.5rem'}}>
                             <h4 style={{fontSize: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem', width: '100%', margin: 0, fontWeight: 600}}>{key}</h4>
                             <button className="action-btn" onClick={() => onCopy(value as string)} title="Sao chép">📋</button>
                           </div>
                           <div className="result-content">{renderContentValue(value)}</div>
                        </div>
                    ))}
                  </div>
                )}
              </div>
          </div>
      );
    }

    return (
      <div className="result-display-wrapper">
        {Object.entries(data).map(([key, value]) => {
          if (key === 'id' || key === '_preview' || !value) return null;
          const isEditing = editingKey === key;
          
          const isPrompt = key.includes('PROMPT');
          const isSuggestion = key.includes('GỢI Ý');

          const shouldShowEdit = isPrompt || isSuggestion;
          const shouldShowCopy = isPrompt || isSuggestion;
          
          const showSyncLoader = isSyncing && isPrompt;


          return (
            <div key={key} className="result-section">
               {showSyncLoader && (
                <div className="sync-loader-overlay">
                    <div className="loader-small"></div>
                    <span>Đang đồng bộ...</span>
                </div>
              )}
              <div className="result-header">
                <h3>{key}</h3>
                {!isEditing && shouldShowCopy && (
                  <div className="result-actions">
                    {shouldShowEdit && 
                        <button className="action-btn" onClick={() => handleStartEdit(key, value as string)} title="Chỉnh sửa">
                        ✏️
                        </button>
                    }
                    <button className="action-btn" onClick={() => onCopy(typeof value === 'object' ? JSON.stringify(value, null, 2) : value as string)} title="Sao chép">
                      📋
                    </button>
                  </div>
                )}
              </div>

              {isEditing ? (
                <div>
                  <textarea
                    ref={textareaRef}
                    value={editText}
                    onChange={handleTextareaChange}
                    className="edit-textarea"
                  />
                  <div className="edit-actions">
                    <button className="btn-edit-cancel" onClick={handleCancelEdit}>Hủy</button>
                    <button className="btn-edit-save" onClick={handleSaveEdit}>Lưu</button>
                  </div>
                </div>
              ) : (
                <div className="result-content">{renderContentValue(value)}</div>
              )}
            </div>
          );
        })}
      </div>
    );
};

// --- MAIN COMPONENT for MEDIA ANALYSIS ---
export const MediaAnalysis = ({ models, resetKeySelection, modelPlan }: { models: ModelConfig, resetKeySelection: () => void, modelPlan: string }) => {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('AI đang phân tích...');
    const [error, setError] = useState<string | null>(null);
    const [resultData, setResultData] = useState<any>(null);
    const [dichPrompt, setDichPrompt] = useState(true);
    const [isDragging, setIsDragging] = useState(false);

    useEffect(() => {
        // Cleanup function to run when the component unmounts or preview changes
        return () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        };
    }, [preview]);

    const toBase64 = (file: File) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });

    const callGeminiForAnalysis = async (currentFile: File) => {
        if (!currentFile) return;
        setIsLoading(true);
        setError(null);
        setResultData(null);
        
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            
            const isImage = currentFile.type.startsWith('image/');
            const contentParts: any[] = [];
            let prompt = '';
            
            const systemInstruction = `You are an expert AI specializing in visual analysis for creative and technical purposes. Your task is to objectively analyze the provided media (images or video frames) and generate structured, detailed descriptions and prompts based on the user's request. Focus on concrete visual elements: subject details (age, ethnicity, facial features, hair, pose, clothing), background elements (environment, lighting), and technical photographic/videographic style (camera angle, composition, color grading). For cultural items like clothing, provide a detailed visual description if the specific name is unknown. Your output must be strictly in the requested JSON format.`;

            if (isImage) {
                setLoadingMessage('Đang xử lý ảnh...');
                const base64Data = await toBase64(currentFile);
                contentParts.push({
                    inlineData: {
                        data: base64Data,
                        mimeType: currentFile.type,
                    },
                });
                prompt = `
                    ### TASK: CREATE A HYPER-DETAILED CLONE OF THE PROVIDED IMAGE ###

                    **1. HYPER-DETAILED OBJECTIVE ANALYSIS:**
                    Perform an exhaustive analysis to capture every possible detail to generate a near-perfect clone.

                    **2. FINAL PROMPT CREATION:**
                    Based on your analysis, write a single, comprehensive English **POSITIVE** prompt. It must be ONLY the positive part.

                    **REQUIRED OUTPUT (STRICTLY JSON FORMAT):**
                    {
                      "PHÂN TÍCH MEDIA": {
                        "Phân tích Chủ thể": {
                          "Tuổi": "string (bằng Tiếng Việt)",
                          "Chủng tộc & Tông màu da": "string (bằng Tiếng Việt)",
                          "Chi tiết Gương mặt": "string (bằng Tiếng Việt)",
                          "Tóc": "string (bằng Tiếng Việt)",
                          "Dáng người & Tư thế": "string (bằng Tiếng Việt)",
                          "Trang phục": "string (bằng Tiếng Việt, LƯU Ý: Phân biệt màu sắc thực của trang phục với màu sắc do ánh sáng môi trường tạo ra. Ví dụ, áo dài trắng dưới ánh nắng vàng có thể trông hơi hồng hoặc vàng, nhưng màu gốc vẫn là màu trắng.)"
                        },
                        "Phân tích Bối cảnh": {
                          "Môi trường": "string (bằng Tiếng Việt)",
                          "Ánh sáng": "string (bằng Tiếng Việt)"
                        },
                        "Phân tích Phong cách Nhiếp ảnh": {
                          "Góc máy & Kiểu máy": "string (bằng Tiếng Việt)",
                          "Bố cục": "string (bằng Tiếng Việt)",
                          "Chỉnh màu": "string (bằng Tiếng Việt)"
                        }
                      },
                      "FINAL PROMPT": "Your final English POSITIVE prompt. DO NOT include the negative prompt.",
                      ${dichPrompt ? '"PROMPT TIẾNG VIỆT": "A high-quality translation of ONLY THE POSITIVE PART of the final prompt into Vietnamese.",' : ''}
                      "GỢI Ý NỀN TẢNG PHÙ HỢP": "Suggest suitable AI image generation platforms for this style of image."
                    }
                `;
            } else { // It's a video
                setLoadingMessage('Đang xử lý thông tin video...');
                const duration = await getVideoDuration(currentFile);

                if (duration > 6) {
                    const numScenes = Math.floor(duration / 6);
                    const framesToExtract = Math.min(numScenes * 4, 24); 
                    setLoadingMessage(`Đang trích xuất ${framesToExtract} khung hình...`);
                    const frames = await extractFrames(currentFile, framesToExtract);
                    for (const frame of frames) {
                        contentParts.push({
                            inlineData: { data: frame, mimeType: 'image/jpeg' },
                        });
                    }

                    prompt = `
                    ### TASK: CREATE HYPER-DETAILED CLONE PROMPTS FOR A LONG VIDEO ###

                    **CONTEXT:** You will receive frames from a long video (${duration.toFixed(1)}s). Conceptually divide it into ${numScenes} distinct scenes.
                    
                    **PRIMARY TASK:**
                    1.  **Overall Analysis:** Briefly analyze the video's overarching theme.
                    2.  **Hyper-Detailed Scene Prompts:** For EACH of the ${numScenes} scenes, create a distinct, hyper-detailed English **POSITIVE** prompt. Each prompt must be ONLY the positive part. **IMPORTANT NOTE:** When describing clothing colors, distinguish the true color from lighting effects (e.g., a white dress under sunlight may look yellowish, but its true color is white).
                    
                    **REQUIRED OUTPUT (STRICTLY JSON FORMAT):**
                    {
                      "isMultiPrompt": true,
                      "PHÂN TÍCH MEDIA": "string (Your brief overall analysis of the entire video, written in VIETNAMESE)",
                      "GỢI Ý NỀN TẢNG PHÙ HỢP": "string (e.g., Veo, Sora, Runway)",
                      "prompts": [
                        // Generate EXACTLY ${numScenes} objects in this array.
                        {
                          "FINAL PROMPT": "string (Hyper-detailed POSITIVE prompt for Scene 1. DO NOT include negative prompt.)",
                          ${dichPrompt ? `"PROMPT TIẾNG VIỆT": "string (Vietnamese translation of ONLY THE POSITIVE PART of Scene 1's prompt)"` : ''}
                        }
                      ]
                    }
                    `;
                } else { // Video <= 6 seconds
                    setLoadingMessage('Đang trích xuất 8 khung hình...');
                    const frames = await extractFrames(currentFile, 8);
                     for (const frame of frames) {
                        contentParts.push({
                            inlineData: { data: frame, mimeType: 'image/jpeg' },
                        });
                    }
                    prompt = `
                    ### TASK: CREATE A HYPER-DETAILED CLONE PROMPT FOR A SHORT VIDEO ###

                    **1. HYPER-DETAILED ANALYSIS (CRITICAL):**
                    Analyze the Subject, Scene & Context, and Videography (including MOTION).

                    **2. FINAL PROMPT CREATION:**
                    Synthesize ALL details from your analysis into a single, comprehensive English **POSITIVE** prompt. It must be ONLY the positive part.

                    **REQUIRED OUTPUT (STRICTLY JSON FORMAT):**
                    {
                      "PHÂN TÍCH MEDIA": {
                        "Tổng quan": "string (Mô tả ngắn gọn về chủ thể, hành động và bối cảnh chung của video, bằng Tiếng Việt)",
                        "Phân tích Chi tiết": {
                            "Chủ thể & Trang phục": "string (bằng Tiếng Việt, LƯU Ý: Phân biệt màu sắc thực của trang phục với màu sắc do ánh sáng môi trường tạo ra. Ví dụ, áo dài trắng dưới ánh nắng vàng có thể trông hơi hồng hoặc vàng, nhưng màu gốc vẫn là màu trắng.)",
                            "Hành động & Chuyển động Camera": "string (CỰC KỲ QUAN TRỌNG: Mô tả chi tiết chuyển động của cả chủ thể và máy quay, bằng Tiếng Việt)",
                            "Bối cảnh & Ánh sáng": "string (bằng Tiếng Việt)",
                            "Phong cách & Chỉnh màu": "string (bằng Tiếng Việt)"
                        }
                      },
                      "FINAL PROMPT": "string (Your single, final English POSITIVE prompt. DO NOT include negative prompt.)",
                      ${dichPrompt ? '"PROMPT TIẾNG VIỆT": "string (A high-quality Vietnamese translation of ONLY THE POSITIVE PART of the final prompt)",' : ''}
                      "GỢI Ý NỀN TẢNG PHÙ HỢP": "string (e.g., Veo, Sora, Runway)"
                    }
                    `;
                }
            }
            
            const safetySettings = [
                { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            ];
            
            const finalContentParts = [{ text: prompt }, ...contentParts];
            
            setLoadingMessage('AI đang phân tích...');
            const response = await ai.models.generateContent({
                model: models.image,
                contents: { parts: finalContentParts },
                config: { 
                    safetySettings,
                    systemInstruction,
                },
            });
            
            const firstCandidate = response.candidates?.[0];

            if (!firstCandidate?.content?.parts?.length) {
                 if (firstCandidate?.finishReason === 'SAFETY' || firstCandidate?.finishReason === 'IMAGE_SAFETY') {
                    throw new Error("IMAGE_SAFETY");
                }
                if (response.promptFeedback?.blockReason === 'SAFETY') {
                    throw new Error("SAFETY_BLOCK");
                }
                throw new Error("EMPTY_RESPONSE");
            }
            
            let jsonString = response.text?.trim() ?? '';
            if (jsonString.startsWith('```json')) {
              jsonString = jsonString.slice(7, -3).trim();
            } else if (jsonString.startsWith('```')) {
              jsonString = jsonString.slice(3, -3).trim();
            }
            
            const parsedData = JSON.parse(jsonString);
            
            const MASTER_NEGATIVE_PROMPT = "(deformed, distorted, disfigured:1.3), poorly drawn, bad anatomy, wrong anatomy, extra limb, missing limb, floating limbs, (mutated hands and fingers:1.4), disconnected limbs, mutation, mutated, ugly, disgusting, blurry, amputation, watermark, signature, text, logo, plastic, fake, cgi, doll, airbrushed, oversaturated";

            if (parsedData.isMultiPrompt && Array.isArray(parsedData.prompts)) {
                parsedData.prompts.forEach((promptObj: any) => {
                    if (promptObj['FINAL PROMPT']) {
                        const positivePrompt = promptObj['FINAL PROMPT'].trim();
                        promptObj['FINAL PROMPT'] = `${positivePrompt} --no ${MASTER_NEGATIVE_PROMPT}`;
                    }
                });
            } else if (parsedData['FINAL PROMPT']) {
                const positivePrompt = parsedData['FINAL PROMPT'].trim();
                parsedData['FINAL PROMPT'] = `${positivePrompt} --no ${MASTER_NEGATIVE_PROMPT}`;
            }

            setResultData(parsedData);

        } catch (e: any) {
            console.error("Lỗi khi gọi Gemini API:", e);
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
            } else if (errorMessage && (errorMessage.includes("frame extraction") || errorMessage.includes("video metadata"))) {
                setError("Lỗi xử lý video. File có thể bị hỏng hoặc không được hỗ trợ.");
            } else {
                setError(`Đã xảy ra lỗi khi phân tích: ${errorMessage}. Vui lòng thử lại.`);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            setFile(selectedFile);
            const newPreview = URL.createObjectURL(selectedFile);
            setPreview(newPreview);
            callGeminiForAnalysis(selectedFile);
        }
    };
    
    const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('drag-over');
        setIsDragging(false);
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile) {
            setFile(droppedFile);
            const newPreview = URL.createObjectURL(droppedFile);
            setPreview(newPreview);
            callGeminiForAnalysis(droppedFile);
        }
    };
    
    const handleDragOver = (e: DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.add('drag-over');
        setIsDragging(true);
    };
    
    const handleDragLeave = (e: DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('drag-over');
        setIsDragging(false);
    };

    const handleRemoveFile = () => {
        setFile(null);
        setPreview(null); // The useEffect hook will handle revoking
        setResultData(null);
        setError(null);
    }
    
    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
    };

    const handleUpdateResult = (key: string, value: string) => {
        setResultData((prev: any) => ({ ...prev, [key]: value }));
    };

    return (
        <div className="main-layout">
            <div className="input-section">
                <div className="card">
                    <h2>1. Tải Lên & Phân Tích</h2>
                    <input type="file" id="file-input" accept="image/*,video/*" onChange={handleFileChange} style={{display: 'none'}} />
                    {!preview ? (
                        <label 
                            htmlFor="file-input" 
                            className="upload-area" 
                            onDrop={handleDrop}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                        >
                            {isDragging ? (
                                <>
                                    <svg className="upload-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                       <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75l3 3m0 0l3-3m-3 3v-7.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <p>Thả file để bắt đầu phân tích</p>
                                </>
                            ) : (
                                <>
                                    <svg className="upload-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l-3.75 3.75M12 9.75l3.75 3.75M3 17.25V6.75c0-1.108.892-2 2-2h14a2 2 0 012 2v10.5a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                                    </svg>
                                    <p>Nhấn hoặc kéo-thả ảnh/video vào đây</p>
                                </>
                            )}
                        </label>
                    ) : (
                        <div className="media-preview-container">
                            {file?.type.startsWith('video/') ? (
                                <video src={preview} className="media-preview" controls />
                            ) : (
                                <img src={preview} alt="Xem trước media" className="media-preview" />
                            )}
                            <button className="btn" style={{marginTop: '1rem', backgroundColor: 'var(--error-color)'}} onClick={handleRemoveFile}>Xóa & Tải Lên Lại</button>
                        </div>
                    )}
                </div>
                 <div className="card">
                    <h2>2. Cài Đặt</h2>
                    <div className="toggle-container">
                        <span>Dịch Prompt sang Tiếng Việt</span>
                        <label className="toggle-switch">
                            <input type="checkbox" checked={dichPrompt} onChange={() => setDichPrompt(p => !p)} />
                            <span className="slider"></span>
                        </label>
                    </div>
                </div>
            </div>

            <div className="output-section">
                <div className="card">
                    <h2>3. Kết Quả</h2>
                    {isLoading && <div className="output-placeholder"><span className="loader"></span>&nbsp;{loadingMessage}</div>}
                    {error && !isLoading && <div className="output-placeholder error">{error}</div>}
                    {resultData && !isLoading && 
                        <ResultDisplay 
                            data={resultData} 
                            onCopy={handleCopy} 
                            onUpdate={handleUpdateResult} 
                            isSyncing={false}
                        />
                    }
                    {!isLoading && !error && !resultData && <div className="output-placeholder">Kết quả phân tích sẽ hiển thị ở đây</div>}
                </div>
            </div>
        </div>
    );
};