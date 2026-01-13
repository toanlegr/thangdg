

import React, { useState, ChangeEvent, useEffect } from 'react';
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";

type ModelConfig = {
    text: string;
    image: string;
}

export const PosterCreator = ({ models, resetKeySelection, modelPlan }: { models: ModelConfig, resetKeySelection: () => void, modelPlan: string }) => {
    const [sourceFile, setSourceFile] = useState<File | null>(null);
    const [sourcePreview, setSourcePreview] = useState<string | null>(null);
    const [mainSubject, setMainSubject] = useState('');
    const [mainText, setMainText] = useState('');
    const [subText, setSubText] = useState('');
    const [posterStyle, setPosterStyle] = useState('Modern');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [outputImage, setOutputImage] = useState<string | null>(null);

    useEffect(() => {
        return () => {
            if (sourcePreview) URL.revokeObjectURL(sourcePreview);
        };
    }, [sourcePreview]);

    const toBase64 = (file: File) => new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = error => reject(error);
    });

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            if (sourcePreview) URL.revokeObjectURL(sourcePreview);
            setSourceFile(selectedFile);
            setSourcePreview(URL.createObjectURL(selectedFile));
            setOutputImage(null);
            setError(null);
        }
    };
    
    const handleGenerate = async () => {
        if (!sourceFile || !mainSubject) {
            setError('Vui lòng tải lên ảnh nguồn và nhập chủ đề chính.');
            return;
        }

        setIsLoading(true);
        setError(null);
        setOutputImage(null);
        
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
            
            const sourceBase64 = await toBase64(sourceFile);
            const sourcePart = { inlineData: { data: sourceBase64, mimeType: sourceFile.type } };
            
            const systemInstruction = `You are an AI expert in graphic design, specializing in creating professional advertising posters. Your task is to combine a source image with text to produce a compelling visual.

Key objectives:
1.  **Isolate Subject:** Identify the main subject from the source image, as described by the user, and cleanly separate it from its background.
2.  **Design Poster:** Create a new poster featuring the isolated subject. The design must adhere to the specified style.
3.  **Integrate Text:** Artistically incorporate the provided headline and subtext into the poster design, ensuring excellent typography and readability.
Your output must be only the final, high-quality poster image.`;

            const prompt = `
            **TASK: CREATE A PROFESSIONAL ADVERTISING POSTER**

            You will be given a source image (IMAGE_SOURCE) and text content. Your task is to design a compelling poster.

            **1. Analyze Source Image:**
            - Identify the main subject in IMAGE_SOURCE. It is described as: "${mainSubject}".
            - Isolate this subject cleanly from its background.

            **2. Design Poster:**
            - Create a new poster with the isolated subject as the central element.
            - The poster's overall style MUST be: **${posterStyle}**.
            - Integrate the following text elements seamlessly and artistically into the design:
                - **Main Headline:** "${mainText}" (If empty, create a very short, catchy headline related to the subject).
                - **Subtext/Slogan:** "${subText}" (If empty, you can omit this or add a very brief complementary text).
            - The design should be high-quality, professional, with excellent typography, color harmony, and composition suitable for advertising.
            - DO NOT include any placeholder text like "Your text here". All text must be final.
            - The output must be a single, complete poster image.
            `.trim().replace(/^\s+/gm, '');

            const textPart = { text: prompt };

            const safetySettings = [
                { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            ];

            const response = await ai.models.generateContent({
                model: models.image,
                contents: { parts: [textPart, sourcePart] },
                config: {
                    safetySettings,
                    systemInstruction,
                },
            });
            
            const firstCandidate = response.candidates?.[0];
            if (!firstCandidate?.content?.parts?.length) {
                 if (firstCandidate?.finishReason === 'SAFETY' || firstCandidate?.finishReason === 'IMAGE_SAFETY') throw new Error("IMAGE_SAFETY");
                if (response.promptFeedback?.blockReason === 'SAFETY') throw new Error("SAFETY_BLOCK");
                throw new Error("EMPTY_RESPONSE");
            }
            
            const imagePartFound = firstCandidate.content.parts.find(p => p.inlineData);

            if (!imagePartFound || !imagePartFound.inlineData) {
                throw new Error("NO_IMAGE_GENERATED");
            }
            
            const base64EncodeString: string = imagePartFound.inlineData.data;
            setOutputImage(`data:${imagePartFound.inlineData.mimeType};base64,${base64EncodeString}`);

        } catch (e: any) {
            console.error("Error creating poster:", e);
            
            const errorMessage = e.message || '';
            let isPermissionError = false;

            try {
                const parsedError = JSON.parse(errorMessage);
                if (parsedError?.error?.status === 'PERMISSION_DENIED' || parsedError?.error?.message?.includes('The caller does not have permission')) {
                    isPermissionError = true;
                }
            } catch (parseError) {
                isPermissionError = errorMessage.includes("PERMISSION_DENIED") || errorMessage.includes("The caller does not have permission");
            }
            
            if (modelPlan === 'pro' && isPermissionError) {
                setError("API Key được chọn không có quyền sử dụng tính năng này. Điều này thường xảy ra với các tính năng Pro khi dự án Google Cloud tương ứng chưa bật thanh toán (billing). Vui lòng chọn một Key khác hoặc bật thanh toán.");
                resetKeySelection();
            } else if (modelPlan === 'pro' && errorMessage.includes("Requested entity was not found")) {
                setError("Lỗi xác thực API Key cho tác vụ Pro. Key của bạn có thể không hợp lệ hoặc không có quyền truy cập model được yêu cầu. Vui lòng chọn lại API Key.");
                resetKeySelection();
            } else if (modelPlan === 'pro' && errorMessage.includes("API key not valid")) {
                setError("API Key không hợp lệ hoặc hết hạn. Vui lòng chọn lại.");
                resetKeySelection();
            } else if (errorMessage === "IMAGE_SAFETY") {
                 setError("AI đã từ chối ảnh do bộ lọc an toàn. Điều này đôi khi xảy ra với các tư thế hoặc bố cục phức tạp. Vui lòng thử lại với một ảnh khác hoặc điều chỉnh nhẹ ảnh gốc (ví dụ: crop ảnh) rồi tải lại.");
            } else if (errorMessage === "SAFETY_BLOCK") {
                setError("Yêu cầu bị chặn vì vi phạm chính sách an toàn của Google AI.");
            } else if (errorMessage === "EMPTY_RESPONSE" || errorMessage === "NO_IMAGE_GENERATED") {
                setError("AI không thể xử lý yêu cầu này. Vui lòng thử với ảnh hoặc văn bản khác.");
            } else {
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
                    <h2>1. Nội dung Poster</h2>
                    <div className="form-group">
                        <label>Ảnh Nguồn (Chủ thể chính)</label>
                        <input type="file" id="poster-source-file" accept="image/*" onChange={handleFileChange} style={{ display: 'none' }} />
                        {!sourcePreview ? (
                            <label htmlFor="poster-source-file" className="upload-area">
                                <svg className="upload-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z" /></svg>
                                <p>Nhấn để chọn ảnh</p>
                            </label>
                        ) : (
                            <div className="media-preview-container">
                                <img src={sourcePreview} alt="Xem trước ảnh nguồn" className="media-preview" />
                            </div>
                        )}
                    </div>
                    <div className="form-group">
                        <label htmlFor="main-subject">Sản phẩm / Chủ đề chính (*)</label>
                        <input
                            id="main-subject"
                            type="text"
                            value={mainSubject}
                            onChange={e => setMainSubject(e.target.value)}
                            placeholder="VD: Nước hoa nam, chiến dịch du lịch..."
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="main-text">Văn bản chính (Tùy chọn)</label>
                        <input
                            id="main-text"
                            type="text"
                            value={mainText}
                            onChange={e => setMainText(e.target.value)}
                            placeholder="VD: 'Hương thơm Đẳng cấp'"
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="sub-text">Văn bản phụ (Tùy chọn)</label>
                        <input
                            id="sub-text"
                            type="text"
                            value={subText}
                            onChange={e => setSubText(e.target.value)}
                            placeholder="VD: 'Giảm giá 50% hôm nay'"
                        />
                    </div>
                </div>
                <div className="card">
                    <h2>2. Phong cách & Tạo</h2>
                     <div className="form-group">
                        <label htmlFor="poster-style">Phong cách Poster</label>
                        <select id="poster-style" className="select-css" value={posterStyle} onChange={e => setPosterStyle(e.target.value)}>
                            <option value="Modern">Hiện đại</option>
                            <option value="Vintage">Cổ điển (Vintage)</option>
                            <option value="Minimalist">Tối giản</option>
                            <option value="Artistic">Nghệ thuật</option>
                            <option value="Corporate">Doanh nghiệp</option>
                            <option value="Futuristic">Tương lai (Futuristic)</option>
                        </select>
                    </div>
                    <button className="btn" onClick={handleGenerate} disabled={!sourceFile || !mainSubject || isLoading}>
                        {isLoading ? <><span className="loader" /> Đang tạo Poster...</> : 'Tạo Poster'}
                    </button>
                </div>
            </div>
            <div className="output-section">
                <div className="card">
                     <h2>3. Kết Quả Poster</h2>
                     {isLoading && <div className="output-placeholder"><span className="loader"></span>&nbsp;AI đang thiết kế, vui lòng chờ...</div>}
                     {error && !isLoading && <div className="output-placeholder error">{error}</div>}
                     {outputImage && !isLoading && (
                        <div className="media-preview-container">
                             <img src={outputImage} alt="Poster được tạo" className="media-preview" style={{maxHeight: 'none'}} />
                             <a href={outputImage} download="generated_poster.png" className="btn" style={{marginTop: '1rem', backgroundColor: 'var(--secondary-color)'}}>
                                Tải Xuống
                             </a>
                        </div>
                     )}
                     {!isLoading && !error && !outputImage && <div className="output-placeholder">Poster sẽ hiển thị ở đây</div>}
                </div>
            </div>
        </div>
    );
};