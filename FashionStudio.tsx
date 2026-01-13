

import React, { useState, ChangeEvent, useEffect } from 'react';
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";

type ModelConfig = {
    text: string;
    image: string;
}

const getImageDimensions = (file: File): Promise<{ width: number, height: number }> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                resolve({ width: img.width, height: img.height });
            };
            img.onerror = () => reject(new Error("Không thể tải ảnh để lấy kích thước."));
            if (e.target?.result) {
                img.src = e.target.result as string;
            } else {
                reject(new Error("Không thể đọc file để lấy kích thước."));
            }
        };
        reader.onerror = () => reject(new Error("Lỗi đọc file."));
        reader.readAsDataURL(file);
    });
};

const getClosestAspectRatio = (width: number, height: number): string => {
    const originalRatio = width / height;
    const supportedRatios: { [key: string]: number } = {
        "16:9": 16 / 9,
        "9:16": 9 / 16,
        "4:3": 4 / 3,
        "3:4": 3 / 4,
        "1:1": 1,
    };

    let closestRatioName = "1:1";
    let minDifference = Infinity;

    for (const [name, ratioValue] of Object.entries(supportedRatios)) {
        const difference = Math.abs(originalRatio - ratioValue);
        if (difference < minDifference) {
            minDifference = difference;
            closestRatioName = name;
        }
    }
    return closestRatioName;
};

export const FashionStudio = ({ models, resetKeySelection, modelPlan }: { models: ModelConfig, resetKeySelection: () => void, modelPlan: string }) => {
    const [modelFile, setModelFile] = useState<File | null>(null);
    const [modelPreview, setModelPreview] = useState<string | null>(null);
    const [productFile, setProductFile] = useState<File | null>(null);
    const [productPreview, setProductPreview] = useState<string | null>(null);

    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('Đang Phối Đồ...');
    const [error, setError] = useState<string | null>(null);
    const [outputImage, setOutputImage] = useState<string | null>(null);

    useEffect(() => {
        // Cleanup function to run when the component unmounts
        return () => {
            if (modelPreview) URL.revokeObjectURL(modelPreview);
            if (productPreview) URL.revokeObjectURL(productPreview);
        };
    }, [modelPreview, productPreview]);

    const toBase64 = (file: File) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>, type: 'model' | 'product') => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            if (type === 'model') {
                if (modelPreview) URL.revokeObjectURL(modelPreview);
                setModelFile(selectedFile);
                setModelPreview(URL.createObjectURL(selectedFile));
            } else {
                if (productPreview) URL.revokeObjectURL(productPreview);
                setProductFile(selectedFile);
                setProductPreview(URL.createObjectURL(selectedFile));
            }
            setOutputImage(null);
            setError(null);
        }
    };
    
    const handleRemoveModelFile = () => {
        if (modelPreview) URL.revokeObjectURL(modelPreview);
        setModelFile(null);
        setModelPreview(null);
    };

    const handleRemoveProductFile = () => {
        if (productPreview) URL.revokeObjectURL(productPreview);
        setProductFile(null);
        setProductPreview(null);
    };

    const handleGenerate = async () => {
        if (!modelFile || !productFile) return;

        setIsLoading(true);
        setError(null);
        setOutputImage(null);
        setLoadingMessage('Đang chuẩn bị ảnh...');

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            
            setLoadingMessage('Đang phân tích tỷ lệ ảnh...');
            const { width, height } = await getImageDimensions(modelFile);
            const aspectRatio = getClosestAspectRatio(width, height);

            const modelBase64 = await toBase64(modelFile);
            const productBase64 = await toBase64(productFile);

            const modelPart = {
                inlineData: { data: modelBase64, mimeType: modelFile.type }
            };
            const productPart = {
                inlineData: { data: productBase64, mimeType: productFile.type }
            };
            
            const systemInstruction = `You are an expert AI specializing in virtual fashion try-on. Your task is to create a photorealistic image of a model wearing a product.

Key objectives:
1.  **Preserve the Model:** The model's original pose, body shape, face, and hair must remain unchanged.
2.  **Preserve the Background:** The background from the model's original photo must be used.
3.  **Maintain Aspect Ratio:** The final output MUST match the aspect ratio of the original model's photo. Do not crop the image.
4.  **Realistic Integration:** The clothing item must be placed onto the model realistically, conforming to their pose with natural lighting, shadows, and fabric wrinkles.
Your output must be only the final, composite image.`;

            const prompt = `
                **TASK: VIRTUAL TRY-ON**

                You will be given two images: one of a person (the model) and one of a clothing item (the product).
                Your task is to create a new, photorealistic image where the person is wearing the clothing item.

                **CRITICAL INSTRUCTIONS:**
                -   **MAINTAIN ASPECT RATIO:** The final output image MUST have the exact same aspect ratio as the original model's photo (${aspectRatio}). Do not crop the image.
                -   **DO NOT CHANGE THE MODEL:** The model's original pose, body, face, and hair must be perfectly preserved.
                -   **DO NOT CHANGE THE BACKGROUND:** The background from the model's photo must be used in the final image.
                -   **REALISTIC FIT:** The product's clothing must be seamlessly and realistically placed onto the model. It must conform to their body and pose, with natural-looking lighting, shadows, and wrinkles.
                -   **FINAL OUTPUT:** The output must be ONLY the final, edited image.
            `.trim().replace(/^\s+/gm, '');
            
            const textPart = { text: prompt };
            
            const safetySettings = [
                { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            ];
            
            setLoadingMessage('AI đang xử lý, vui lòng chờ...');
            const response = await ai.models.generateContent({
                model: models.image,
                contents: { parts: [textPart, modelPart, productPart] },
                config: { 
                    safetySettings,
                    systemInstruction,
                    imageConfig: {
                        aspectRatio: aspectRatio,
                    }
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

            const imagePart = firstCandidate.content.parts.find(p => p.inlineData);
            if (!imagePart || !imagePart.inlineData) {
                throw new Error("NO_IMAGE_GENERATED");
            }
            
            const base64String = imagePart.inlineData.data;
            const mimeType = imagePart.inlineData.mimeType;
            setOutputImage(`data:${mimeType};base64,${base64String}`);

        } catch (e: any) {
            console.error("Lỗi khi phối đồ:", e);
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
                setError("AI đã từ chối ảnh do bộ lọc an toàn. Điều này đôi khi xảy ra với các tư thế hoặc bố cục phức tạp. Vui lòng thử lại với một ảnh khác hoặc điều chỉnh nhẹ ảnh gốc (ví dụ: crop ảnh) rồi tải lại.");
            } else if (errorMessage.includes("SAFETY_BLOCK")) {
                setError("Yêu cầu bị chặn do vi phạm chính sách an toàn của Google AI.");
            } else if (errorMessage === "EMPTY_RESPONSE" || errorMessage === "NO_IMAGE_GENERATED") {
                setError("AI không thể xử lý yêu cầu này. Vui lòng thử với ảnh khác.");
            }
            else {
                setError(`Đã xảy ra lỗi không xác định: ${errorMessage}. Vui lòng thử lại.`);
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="main-layout">
            <div className="input-section">
                <div className="card">
                    <h2>1. Tải Lên Ảnh</h2>
                    <div className="form-group">
                        <label>Ảnh Model</label>
                        <input type="file" id="model-file-input" accept="image/*" onChange={(e) => handleFileChange(e, 'model')} style={{ display: 'none' }} />
                        {!modelPreview ? (
                            <label htmlFor="model-file-input" className="upload-area">
                                <svg className="upload-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>
                                <p>Nhấn để chọn ảnh người mẫu</p>
                            </label>
                        ) : (
                            <div className="builder-preview-container">
                                <img src={modelPreview} alt="Xem trước model" className="builder-media-preview" />
                                <button className="remove-preview-btn" onClick={handleRemoveModelFile}>×</button>
                            </div>
                        )}
                    </div>
                    <div className="form-group">
                        <label>Ảnh Sản Phẩm</label>
                        <input type="file" id="product-file-input" accept="image/*" onChange={(e) => handleFileChange(e, 'product')} style={{ display: 'none' }} />
                         {!productPreview ? (
                            <label htmlFor="product-file-input" className="upload-area">
                                <svg className="upload-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.158 0a.002.002 0 01-.002.002.002.002 0 01-.002-.002.002.002 0 01.002-.002.002.002 0 01.002.002z" /></svg>
                                <p>Nhấn để chọn ảnh sản phẩm</p>
                            </label>
                        ) : (
                            <div className="builder-preview-container">
                                <img src={productPreview} alt="Xem trước sản phẩm" className="builder-media-preview" />
                                 <button className="remove-preview-btn" onClick={handleRemoveProductFile}>×</button>
                            </div>
                        )}
                    </div>
                </div>
                 <div className="card">
                    <h2>2. Phối Đồ</h2>
                     <button className="btn" onClick={handleGenerate} disabled={!modelFile || !productFile || isLoading}>
                        {isLoading ? <><span className="loader" /> {loadingMessage}</> : 'Bắt Đầu Phối Đồ'}
                    </button>
                </div>
            </div>
            <div className="output-section">
                <div className="card">
                     <h2>3. Kết Quả</h2>
                     {isLoading && <div className="output-placeholder"><span className="loader"></span>&nbsp;{loadingMessage}</div>}
                     {error && !isLoading && <div className="output-placeholder error">{error}</div>}
                     {outputImage && !isLoading && (
                        <div className="media-preview-container">
                             <img src={outputImage} alt="Kết quả phối đồ" className="media-preview" style={{maxHeight: 'none'}} />
                             <a href={outputImage} download="fashion-studio-result.png" className="btn" style={{marginTop: '1rem', backgroundColor: 'var(--secondary-color)'}}>
                                Tải Xuống
                             </a>
                        </div>
                     )}
                     {!isLoading && !error && !outputImage && <div className="output-placeholder">Kết quả phối đồ sẽ hiển thị ở đây</div>}
                </div>
            </div>
        </div>
    );
};