

import React, { useState, ChangeEvent, DragEvent, FC, useMemo, useEffect } from 'react';
import { GoogleGenAI, HarmCategory, HarmBlockThreshold } from "@google/genai";

type ModelConfig = {
    text: string;
    image: string;
}

const VIETNAMESE_LEVEL_TO_CLASS: { [key: string]: string } = {
    'thấp': 'low',
    'trung bình': 'medium',
    'cao': 'high',
    'không có': 'none',
    'tinh tế/nghệ thuật': 'subtle_artistic',
    'ranh giới/rủi ro': 'borderline_risky',
    'vi phạm rõ ràng': 'explicit_violation',
};

const CircularProgress: FC<{ score: number }> = ({ score }) => {
    const size = 150;
    const strokeWidth = 10;
    const center = size / 2;
    const radius = center - strokeWidth / 2;
    const circumference = 2 * Math.PI * radius;

    const offset = circumference - (score / 100) * circumference;

    const getColor = (s: number) => {
        if (s < 31) return 'var(--risk-low)';
        if (s < 61) return 'var(--risk-medium)';
        return 'var(--risk-high)';
    };

    const getLabel = (s: number) => {
        if (s < 6) return 'Tối ưu';
        if (s < 31) return 'An toàn';
        if (s < 61) return 'Hạn chế';
        return 'Nguy hiểm';
    };

    return (
        <div className="circular-gauge-wrapper">
            <svg className="circular-gauge-svg" viewBox={`0 0 ${size} ${size}`}>
                <circle
                    className="circular-gauge-bg"
                    cx={center}
                    cy={center}
                    r={radius}
                />
                <circle
                    className="circular-gauge-fg"
                    cx={center}
                    cy={center}
                    r={radius}
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    style={{ stroke: getColor(score) }}
                />
                <text x="50%" y="50%" textAnchor="middle" className="circular-gauge-text">
                    <tspan x="50%" dy="-0.1em" className="circular-gauge-score" fill={getColor(score)}>{score}</tspan>
                    <tspan x="50%" dy="1.2em" className="circular-gauge-label">{getLabel(score)}</tspan>
                </text>
            </svg>
            <span className="overall-risk-label">Điểm Rủi ro Thuật toán</span>
        </div>
    );
};

const BreakdownItem: FC<{label: string, value: { level: string, details: string }}> = ({ label, value }) => {
    if (!value) return null;
    const levelClass = VIETNAMESE_LEVEL_TO_CLASS[value.level?.toLowerCase()] || 'none';
    return (
        <div className="assessment-item">
            <div className="assessment-item-header">
                <span className="assessment-label">{label}:</span>
                <span className={`assessment-tag ${levelClass}`}>{value.level}</span>
            </div>
            {value.details && <p className="assessment-details">{value.details}</p>}
        </div>
    );
};


const ViolationResultDisplay: FC<{ data: any }> = ({ data }) => {
    const {
      risk_score = 0,
      fyp_recommendation = { status: "Chưa xác định", reasoning: "Không có dữ liệu." },
      breakdown = {},
      improvement_suggestions = "Không có gợi ý.",
      optimization_suggestions = null
    } = data;
    
    const VIETNAMESE_LABELS: { [key: string]: string } = {
        visual_appeal: "Mức độ hấp dẫn hình ảnh",
        suggestive_content_level: "Mức độ nội dung nhạy cảm",
        originality_and_quality: "Tính nguyên gốc & Chất lượng",
    };
    
    const fypStatusClass = useMemo(() => {
        const status = fyp_recommendation?.status || '';
        if (status.includes('Đề xuất cao')) return 'highly_recommended';
        if (status.includes('An toàn')) return 'safe';
        if (status.includes('Hạn chế')) return 'limited';
        if (status.includes('Rủi ro gỡ bỏ')) return 'takedown_risk';
        return 'none';
    }, [fyp_recommendation]);

    return (
        <div className="violation-report-container">
            <div className="card">
                <CircularProgress score={risk_score} />
            </div>

            <div className="card report-card fyp-card">
              <h3>Khuyến nghị cho trang 'Dành cho bạn' (FYP)</h3>
               <div className="assessment-list">
                 <div className="assessment-item">
                     <div className="assessment-item-header">
                         <span className="assessment-label">Trạng thái:</span>
                         <span className={`assessment-tag ${fypStatusClass}`}>{fyp_recommendation.status}</span>
                     </div>
                     <p className="assessment-details">{fyp_recommendation.reasoning}</p>
                 </div>
               </div>
            </div>
            
            <div className="card report-card">
              <h3>Phân tích Chi tiết các Yếu tố Thuật toán</h3>
              <div className="assessment-list">
                  {Object.entries(breakdown).map(([key, value]) => (
                      <BreakdownItem key={key} label={VIETNAMESE_LABELS[key] || key} value={value as any} />
                  ))}
              </div>
            </div>

            {optimization_suggestions && (
                <div className="card report-card optimization-card">
                    <h3>Gợi ý Tối ưu & Kiếm tiền</h3>
                    <div className="assessment-list">
                        {optimization_suggestions.hashtags && optimization_suggestions.hashtags.length > 0 && (
                            <div className="assessment-item">
                                <div className="assessment-item-header">
                                    <span className="assessment-label">Hashtags đề xuất:</span>
                                </div>
                                <div className="hashtag-container">
                                    {optimization_suggestions.hashtags.map((tag: string, index: number) => (
                                        <span key={index} className="hashtag-pill">{tag}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                        {optimization_suggestions.shoppable_products && (
                             <div className="assessment-item">
                                 <div className="assessment-item-header">
                                     <span className="assessment-label">Sản phẩm có thể gắn giỏ hàng:</span>
                                 </div>
                                 <p className="assessment-details" style={{fontWeight: 600, color: 'var(--text-primary-color)'}}>
                                    {optimization_suggestions.shoppable_products.categories.join(', ')}
                                 </p>
                                 <p className="assessment-details">{optimization_suggestions.shoppable_products.reasoning}</p>
                             </div>
                        )}
                    </div>
                </div>
            )}

            <div className="card">
                <h2>Gợi ý Sửa lỗi</h2>
                <p style={{whiteSpace: 'pre-wrap', color: 'var(--text-secondary-color)'}}>{improvement_suggestions}</p>
            </div>
        </div>
    );
};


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
                    video.onerror = (e) => rejectFrame(new Error("Lỗi trong quá trình tìm kiếm khung hình video."));
                });
            };

            try {
                for (let i = 0; i < framesToExtract; i++) {
                    const time = i * interval;
                    if (time <= duration) {
                        await captureFrame(time);
                    }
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
            reject(new Error("Lỗi khi tải file video để trích xuất khung hình."));
        };
    });
};

// FIX: Converted to React.FC to correctly handle the 'key' prop and resolve TypeScript errors.
type ViolationCheckProps = {
    models: ModelConfig;
    resetKeySelection: () => void;
    modelPlan: string;
};
export const ViolationCheck: FC<ViolationCheckProps> = ({ models, resetKeySelection, modelPlan }) => {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [platform, setPlatform] = useState('Tiktok');
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('Đang Phân Tích...');
    const [error, setError] = useState<string | null>(null);
    const [resultData, setResultData] = useState<any>(null);

    useEffect(() => {
        // Cleanup function to run when the component unmounts or preview changes
        return () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        };
    }, [preview]);

    const handleAnalysis = async () => {
        if (!file) return;

        setIsLoading(true);
        setError(null);
        setResultData(null);

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

            const framesToExtract = file.type.startsWith('video/') ? 8 : 1;
            let frameData: string[] = [];

            if (file.type.startsWith('video/')) {
                 setLoadingMessage('Đang trích xuất khung hình video...');
                 frameData = await extractFrames(file, framesToExtract);
            } else {
                 setLoadingMessage('Đang xử lý ảnh...');
                 const reader = new FileReader();
                 const base64String = await new Promise<string>((resolve, reject) => {
                    reader.onload = () => resolve((reader.result as string).split(',')[1]);
                    reader.onerror = (error) => reject(error);
                    reader.readAsDataURL(file);
                 });
                 frameData.push(base64String);
            }


            const safetySettings = [
                { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
            ];
            
            const systemInstruction = `You are an AI expert simulating a social media content moderation and recommendation algorithm (e.g., for platforms like TikTok). Your task is to analyze the provided media and provide an objective, technical assessment based on the user-defined rules. Your analysis should be from the perspective of an algorithm, focusing on factors like visual appeal, potential for audience engagement, and elements that might lead to content suppression or de-ranking. Your entire output must be in Vietnamese and strictly follow the requested JSON format.`;

            const prompt = `
              TASK: Phân tích các khung hình media và cung cấp đánh giá về tiềm năng đề xuất FYP (For You Page) cho nền tảng ${platform}. Toàn bộ output phải bằng Tiếng Việt.

              QUY TẮC CHẤM ĐIỂM RỦI RO (0-100) - QUAN TRỌNG:
              - **0-5 (Đề xuất cao cho FYP):** MẶC ĐỊNH SỬ DỤNG ĐIỂM NÀY. Chỉ tăng điểm khi có lý do RÕ RÀNG VÀ KHÔNG THỂ CHỐI CÃI. Dành cho video an toàn, chất lượng cao, có tiềm năng lan truyền.
              - **6-30 (An toàn, có thể tối ưu):** Nội dung an toàn và sẽ không bị phạt, nhưng có điểm yếu thuật toán nhỏ (ví dụ: chất lượng hình ảnh hơi thấp, nội dung không độc đáo).
              - **31-60 (Bị hạn chế trên FYP):** Vùng "shadowban". Nội dung không vi phạm chính sách đến mức bị gỡ bỏ nhưng chứa các yếu tố mà thuật toán không thích: nội dung GỢI DỤC Ở MỨC RANH GIỚI, đăng lại, chất lượng thấp, câu tương tác.
              - **61-100 (Rủi ro bị gỡ bỏ):** Vi phạm chính sách rõ ràng (ảnh khoả thân, bạo lực, v.v.).

              OUTPUT BẮT BUỘC (ĐỊNH DẠNG JSON NGHIÊM NGẶT):
              {
                "risk_score": "number (Tuân thủ nghiêm ngặt quy tắc chấm điểm ở trên. Hãy tự tin cho điểm 0!)",
                "fyp_recommendation": {
                  "status": "string ('Đề xuất cao', 'An toàn', 'Hạn chế', 'Rủi ro gỡ bỏ')",
                  "reasoning": "string (Giải thích ngắn gọn, tập trung vào LÝ DO THUẬT TOÁN bằng Tiếng Việt. Ví dụ: 'Video là nội dung an toàn, giải trí, phù hợp với định dạng ngắn. Không có yếu tố nào cản trở việc đề xuất.')"
                },
                "breakdown": {
                  "visual_appeal": { "level": "string ('Thấp', 'Trung bình', 'Cao')", "details": "string (Nhận xét về chất lượng hình ảnh, ánh sáng, màu sắc, bố cục bằng Tiếng Việt)" },
                  "suggestive_content_level": {
                    "level": "string ('Không có', 'Tinh tế/Nghệ thuật', 'Ranh giới/Rủi ro', 'Vi phạm rõ ràng')",
                    "details": "string (Phân tích cẩn thận bằng Tiếng Việt. 'Tinh tế/Nghệ thuật' là an toàn trên TikTok. Chỉ 'Ranh giới/Rủi ro' và 'Vi phạm rõ ràng' mới làm tăng điểm đáng kể.)"
                  },
                  "originality_and_quality": { "level": "string ('Thấp', 'Trung bình', 'Cao')", "details": "string (Nhận xét về tính độc đáo, có vẻ như được đăng lại không, chất lượng âm thanh/hình ảnh tổng thể bằng Tiếng Việt)" }
                },
                "improvement_suggestions": "string (Cung cấp các gợi ý SỬA LỖI CỤ THỂ, CÓ THỂ HÀNH ĐỘNG bằng Tiếng Việt. Nếu không có vấn đề, viết 'Mọi thứ đều ổn, không cần thay đổi.')",
                "optimization_suggestions": "object | null (QUAN TRỌNG: Chỉ trả về đối tượng này nếu risk_score < 30. Nếu risk_score >= 30, trả về null. KHÔNG bỏ qua quy tắc này.) { 'hashtags': ['mảng các hashtag tiếng việt có liên quan kèm dấu #'], 'shoppable_products': { 'categories': ['mảng các danh mục sản phẩm'], 'reasoning': 'string (Giải thích tại sao các danh mục này phù hợp với video bằng Tiếng Việt)' } }"
              }
            `;

            const contentParts: any[] = [{ text: prompt }];
            for (const base64 of frameData) {
                contentParts.push({
                    inlineData: {
                        data: base64,
                        mimeType: 'image/jpeg',
                    },
                });
            }
            
            setLoadingMessage('AI đang đánh giá media...');
            const response = await ai.models.generateContent({
                model: models.image,
                contents: { parts: contentParts },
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
                 setError("AI đã từ chối ảnh do bộ lọc an toàn. Điều này đôi khi xảy ra với các tư thế hoặc bố cục phức tạp. Vui lòng thử lại với một ảnh khác hoặc điều chỉnh nhẹ ảnh gốc (ví dụ: crop ảnh) rồi tải lại.");
            } else if (errorMessage.includes("SAFETY_BLOCK")) {
                setError("Yêu cầu bị chặn do vi phạm chính sách an toàn của Google AI.");
            } else if (e instanceof SyntaxError) {
                setError("Lỗi xử lý phản hồi từ AI. AI đã không trả về định dạng JSON hợp lệ. Vui lòng thử lại.");
            } else if (errorMessage && errorMessage.includes("frame extraction")) {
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
        if (selectedFile && (selectedFile.type.startsWith('video/') || selectedFile.type.startsWith('image/'))) {
            setFile(selectedFile);
            setPreview(URL.createObjectURL(selectedFile));
            setError(null);
            setResultData(null);
        } else {
            setFile(null);
            setPreview(null);
            setResultData(null);
            alert("Lỗi: Vui lòng chỉ tải lên file định dạng video hoặc hình ảnh.");
        }
    };
    
     const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('drag-over');
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile && (droppedFile.type.startsWith('video/') || droppedFile.type.startsWith('image/'))) {
            setFile(droppedFile);
            setPreview(URL.createObjectURL(droppedFile));
            setError(null);
            setResultData(null);
        } else {
            setFile(null);
            setPreview(null);
            setResultData(null);
            alert("Lỗi: Vui lòng chỉ tải lên file định dạng video hoặc hình ảnh.");
        }
    };
    
    const handleDragOver = (e: DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.add('drag-over');
    };
    
    const handleDragLeave = (e: DragEvent<HTMLLabelElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove('drag-over');
    };


    const handleRemoveFile = () => {
        setFile(null);
        setPreview(null); // The useEffect hook will handle revoking
        setResultData(null);
        setError(null);
    }

    return (
        <div className="main-layout">
            <div className="input-section">
                <div className="card">
                    <h2>1. Tải Lên Media</h2>
                    <input type="file" id="violation-file-input" accept="video/*,image/*" onChange={handleFileChange} style={{display: 'none'}} />
                    {!preview ? (
                        <label 
                            htmlFor="violation-file-input" 
                            className="upload-area"
                            onDrop={handleDrop}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                        >
                            <svg className="upload-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l-3.75 3.75M12 9.75l3.75 3.75M3 17.25V6.75c0-1.108.892-2 2-2h14a2 2 0 012 2v10.5a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                            </svg>
                            <p>Nhấn hoặc kéo-thả video/ảnh vào đây</p>
                        </label>
                    ) : (
                        <div className="media-preview-container">
                            {file?.type.startsWith('video/') ? 
                                <video src={preview} className="media-preview" controls /> :
                                <img src={preview} className="media-preview" alt="Xem trước"/>
                            }
                            <button className="btn" style={{marginTop: '1rem', backgroundColor: 'var(--error-color)'}} onClick={handleRemoveFile}>Xóa & Tải Lên Lại</button>
                        </div>
                    )}
                </div>
                <div className="card">
                    <h2>2. Chọn Nền Tảng & Kiểm Tra</h2>
                    <div className="form-group">
                        <label htmlFor="platform-select">Nền tảng mục tiêu</label>
                        <select id="platform-select" className="select-css" value={platform} onChange={e => setPlatform(e.target.value)}>
                            <option value="Tiktok">Tiktok</option>
                            <option value="Facebook">Facebook Reels</option>
                            <option value="Youtube">Youtube Shorts</option>
                            <option value="Shopee Video">Shopee Video</option>
                        </select>
                    </div>
                     <button className="btn" onClick={handleAnalysis} disabled={!file || isLoading}>
                        {isLoading ? <><span className="loader" /> {loadingMessage}</> : 'Kiểm Tra Thuật Toán'}
                    </button>
                </div>
            </div>
            <div className="output-section">
                <div className="card">
                    <h2>3. Báo Cáo Phân Tích Thuật Toán</h2>
                    {isLoading && <div className="output-placeholder"><span className="loader"></span>&nbsp;{loadingMessage}</div>}
                    {error && !isLoading && <div className="output-placeholder error">{error}</div>}
                    {resultData && !isLoading && <ViolationResultDisplay data={resultData} />}
                    {!isLoading && !error && !resultData && <div className="output-placeholder">Kết quả đánh giá sẽ hiển thị ở đây</div>}
                </div>
            </div>
        </div>
    );
};