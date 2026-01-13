
import React, { useState, useEffect } from 'react';

// --- HELPER for rendering structured content (for MultiPromptDisplay) ---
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

// --- CHILD COMPONENT for displaying multi-prompt builder results ---
export const MultiPromptDisplay = ({ data }: { data: any }) => {
    const [activeTab, setActiveTab] = useState(0);

    const handleCopy = (text: string) => {
        navigator.clipboard.writeText(text);
    };

    const activePromptData = data.prompts?.[activeTab];
    
    return (
        <div className="result-display-wrapper">
            {Object.entries(data).map(([key, value]) => {
                if (key === 'prompts' || key === 'isMultiPrompt' || !value) return null;
                return (
                    <div key={key} className="result-section">
                        <div className="result-header">
                            <h3>{key}</h3>
                            {typeof value === 'string' && <button className="action-btn" onClick={() => handleCopy(value as string)} title="Sao chép">📋</button>}
                        </div>
                        <div className="result-content" style={{fontFamily: 'var(--font-family)', fontSize: '1rem', whiteSpace: 'pre-wrap'}}>
                            {value as string}
                        </div>
                    </div>
                );
            })}

            {data.prompts && (
                <div className="result-section">
                    <div className="result-header"><h3>FINAL PROMPTS</h3></div>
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
                                        <button className="action-btn" onClick={() => handleCopy(value as string)} title="Sao chép">📋</button>
                                    </div>
                                    <div className="result-content">{renderContentValue(value)}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};


export const PromptBuilder = ({ onGenerate, isLoading }: { onGenerate: (settings: any) => void, isLoading: boolean }) => {
    const [description, setDescription] = useState('');
    const [platform, setPlatform] = useState('Google Flow');
    const [aspectRatio, setAspectRatio] = useState('16:9');
    const [locks, setLocks] = useState({ face: true, body: true, outfit: true, cameraDistance: true, zoom: true });
    const [isSlowMo, setIsSlowMo] = useState(false);
    const [isTimelapse, setIsTimelapse] = useState(false);
    const [styles, setStyles] = useState({ style: 'AUTO', device: 'AUTO', angle: 'AUTO' });
    const [refFile, setRefFile] = useState<File | null>(null);
    const [refPreview, setRefPreview] = useState<string | null>(null);
    
    useEffect(() => {
        // Cleanup object URL on component unmount
        return () => {
            if (refPreview) {
                URL.revokeObjectURL(refPreview);
            }
        };
    }, [refPreview]);

    // Hard-lock settings when Grok is selected for better consistency
    useEffect(() => {
        if (platform === 'Grok') {
            setIsSlowMo(false); // Lock slow motion OFF
            // Timelapse is now allowed for Grok
            setLocks({ // Lock all consistency features ON
                face: true,
                body: true,
                outfit: true,
                cameraDistance: true,
                zoom: true
            });
        }
    }, [platform]);
    
    useEffect(() => {
        if (isTimelapse) setIsSlowMo(false);
    }, [isTimelapse]);

    useEffect(() => {
        if (isSlowMo) setIsTimelapse(false);
    }, [isSlowMo]);

    const handleLockChange = (lockName: keyof typeof locks) => {
        setLocks(prev => ({...prev, [lockName]: !prev[lockName]}));
    };
    
    const handleStyleChange = (styleName: keyof typeof styles, value: string) => {
        setStyles(prev => ({...prev, [styleName]: value}));
    };

    const handleRefFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            if (refPreview) URL.revokeObjectURL(refPreview);
            setRefFile(selectedFile);
            setRefPreview(URL.createObjectURL(selectedFile));
        }
    };

    const handleRemoveRefFile = () => {
        if (refPreview) URL.revokeObjectURL(refPreview);
        setRefFile(null);
        setRefPreview(null);
    };

    const handleSubmit = () => {
        onGenerate({ description, platform, locks, styles, refFile, isSlowMo, isTimelapse, aspectRatio });
    };

    return (
        <div className="card">
            <div className="form-group">
                <label htmlFor="description">Mô tả ý tưởng (Tiếng Việt)</label>
                <textarea 
                    id="description" 
                    rows={4}
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="VD: một phi hành gia cưỡi ngựa trên sao Hỏa. Hoặc 'kịch bản video 18s về một con tàu cướp biển chiến đấu...' để tạo chuỗi video."
                />
            </div>

            <div className="form-group">
                 <label>Ảnh/video tham khảo (Tùy chọn)</label>
                <input type="file" id="builder-file-input" accept="image/*,video/*" onChange={handleRefFileChange} style={{display: 'none'}} />
                {!refPreview ? (
                    <label htmlFor="builder-file-input" className="builder-upload-area">
                        <p>Nhấn để chọn file tham khảo</p>
                    </label>
                ) : (
                    <div className="builder-preview-container">
                        {refFile?.type.startsWith('video/') ? (
                            <video src={refPreview} className="builder-media-preview" controls />
                        ) : (
                            <img src={refPreview} alt="Xem trước tham khảo" className="builder-media-preview" />
                        )}
                        <button className="remove-preview-btn" onClick={handleRemoveRefFile}>×</button>
                    </div>
                )}
            </div>

            <div className="form-row" style={{ gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="platform">Nền tảng mục tiêu</label>
                    <select id="platform" className="select-css" value={platform} onChange={e => setPlatform(e.target.value)}>
                        <option>Google Flow</option>
                        <option>Veo3</option>
                        <option>Grok</option>
                    </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="video-ar">Tỷ lệ khung hình</label>
                    <select id="video-ar" className="select-css" value={aspectRatio} onChange={e => setAspectRatio(e.target.value)}>
                        <option value="16:9">16:9 (Ngang)</option>
                        <option value="9:16">9:16 (Dọc)</option>
                        <option value="1:1">1:1 (Vuông)</option>
                        <option value="4:3">4:3 (Ngang)</option>
                        <option value="3:4">3:4 (Dọc)</option>
                    </select>
                </div>
            </div>

             <div className="form-group">
                <label>Phong cách (STYLE)</label>
                 <div className="form-row">
                    <select className="select-css" value={styles.style} onChange={e => handleStyleChange('style', e.target.value)}>
                        <option value="AUTO">Tự động</option>
                        <option value="Cinematic">Điện ảnh</option>
                        <option value="Hyperrealistic">Siêu thực</option>
                        <option value="Anime">Hoạt hình Anime</option>
                        <option value="Fantasy">Giả tưởng</option>
                        <option value="Sci-Fi">Khoa học viễn tưởng</option>
                        <option value="Vintage">Cổ điển (Vintage)</option>
                    </select>
                     <select className="select-css" value={styles.device} onChange={e => handleStyleChange('device', e.target.value)}>
                        <option value="AUTO">Tự động</option>
                        <option value="DSLR">Máy ảnh DSLR</option>
                        <option value="Cinema Camera">Máy quay phim</option>
                        <option value="Drone">Drone / Flycam</option>
                        <option value="Smartphone">Điện thoại</option>
                        <option value="GoPro">Máy quay hành động (GoPro)</option>
                    </select>
                     <select className="select-css" value={styles.angle} onChange={e => handleStyleChange('angle', e.target.value)}>
                        <option value="AUTO">Tự động</option>
                        <option value="Eye-level">Ngang tầm mắt</option>
                        <option value="Low angle">Góc thấp</option>
                        <option value="High angle">Góc cao</option>
                        <option value="Bird's-eye view">Góc nhìn từ trên xuống</option>
                        <option value="Dutch angle">Góc nghiêng</option>
                    </select>
                </div>
            </div>
             <div className="form-group">
                <label>Hiệu ứng (EFFECTS)</label>
                <div className="toggle-container" style={{marginBottom: '0.75rem'}}>
                    <span>Chuyển động chậm (Slow Motion)</span>
                    <label className="toggle-switch">
                        <input
                            type="checkbox"
                            checked={isSlowMo}
                            onChange={() => setIsSlowMo(p => !p)}
                            disabled={platform === 'Grok' || isTimelapse}
                        />
                        <span className="slider"></span>
                    </label>
                </div>
                <div className="toggle-container">
                    <span>Timelapse</span>
                    <label className="toggle-switch">
                        <input
                            type="checkbox"
                            checked={isTimelapse}
                            onChange={() => setIsTimelapse(p => !p)}
                            disabled={isSlowMo}
                        />
                        <span className="slider"></span>
                    </label>
                </div>
            </div>
            <div className="form-group">
                <label>Khóa (LOCKS)</label>
                {Object.entries({face: 'FACE_LOCK', body: 'BODY_LOCK', outfit: 'OUTFIT_LOCK', cameraDistance: 'CAMERA_DISTANCE_LOCK', zoom: 'CAMERA_ZOOM_LOCK'}).map(([key, label]) => (
                    <div className="toggle-container" key={key} style={{marginBottom: '0.5rem'}}>
                        <span>{label}</span>
                        <label className="toggle-switch">
                            <input
                                type="checkbox"
                                checked={locks[key as keyof typeof locks]}
                                onChange={() => handleLockChange(key as keyof typeof locks)}
                                disabled={platform === 'Grok'}
                            />
                            <span className="slider"></span>
                        </label>
                    </div>
                ))}
            </div>
            <button className="btn" onClick={handleSubmit} disabled={!description || isLoading}>
                {isLoading ? <span className="loader"></span> : 'Tạo Prompt Chuyên Nghiệp'}
            </button>
        </div>
    );
};

export const ImagePromptBuilder = ({ onGenerate, isLoading }: { onGenerate: (settings: any) => void, isLoading: boolean }) => {
    const [description, setDescription] = useState('');
    const [platform, setPlatform] = useState('Google Flow');
    const [styleMode, setStyleMode] = useState('AUTO');
    const [cameraDevice, setCameraDevice] = useState('AUTO');
    const [cameraAngle, setCameraAngle] = useState('AUTO');
    const [cameraDistance, setCameraDistance] = useState('AUTO');
    const [aspectRatio, setAspectRatio] = useState('AUTO');
    const [beautyFilter, setBeautyFilter] = useState(false);
    const [evenLighting, setEvenLighting] = useState(false);

    const handleSubmit = () => {
        onGenerate({ description, platform, styleMode, cameraDevice, beautyFilter, evenLighting, cameraAngle, cameraDistance, aspectRatio });
    };

    return (
        <div className="card">
            <div className="form-group">
                <label htmlFor="img-description">Mô tả ý tưởng (Tiếng Việt)</label>
                <textarea
                    id="img-description"
                    rows={3}
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="VD: cô gái mặc áo bà ba màu hồng đứng trên cầu khỉ, tay cầm nón lá (mô tả rõ 'áo bà ba' để AI không nhầm thành 'áo dài')"
                />
            </div>

            <div className="form-group">
                <label htmlFor="img-platform">Nền tảng mục tiêu (TARGET_PLATFORM)</label>
                <select id="img-platform" className="select-css" value={platform} onChange={e => setPlatform(e.target.value)}>
                    <option>Google Flow</option>
                    <option>Gemini</option>
                    <option>Grok</option>
                </select>
            </div>

            <div className="form-row" style={{gridTemplateColumns: '1fr 1fr 1fr', marginBottom: '1.5rem', gap: '1rem'}}>
                <div className="form-group" style={{marginBottom: 0}}>
                    <label htmlFor="img-style">Phong cách</label>
                    <select id="img-style" className="select-css" value={styleMode} onChange={e => setStyleMode(e.target.value)}>
                        <option value="AUTO">Tự động</option>
                        <option value="DOI_THUONG">Đời thường</option>
                        <option value="DIEN_ANH">Điện ảnh</option>
                    </select>
                </div>
                <div className="form-group" style={{marginBottom: 0}}>
                    <label htmlFor="img-device">Thiết bị</label>
                    <select id="img-device" className="select-css" value={cameraDevice} onChange={e => setCameraDevice(e.target.value)}>
                        <option value="AUTO">Tự động</option>
                        <option value="PHONE">Điện thoại</option>
                        <option value="CAMERA">Máy ảnh</option>
                    </select>
                </div>
                 <div className="form-group" style={{marginBottom: 0}}>
                    <label htmlFor="img-angle">Góc máy</label>
                    <select id="img-angle" className="select-css" value={cameraAngle} onChange={e => setCameraAngle(e.target.value)}>
                        <option value="AUTO">Tự động</option>
                        <option value="Eye-level">Ngang tầm mắt</option>
                        <option value="Low angle">Góc thấp</option>
                        <option value="High angle">Góc cao</option>
                        <option value="Bird's-eye view">Góc nhìn từ trên xuống</option>
                        <option value="Dutch angle">Góc nghiêng</option>
                    </select>
                </div>
            </div>
            
             <div className="form-row" style={{gridTemplateColumns: '1fr 1fr', marginBottom: '1.5rem', gap: '1rem'}}>
                 <div className="form-group" style={{marginBottom: 0}}>
                    <label htmlFor="img-distance">Khoảng cách</label>
                    <select id="img-distance" className="select-css" value={cameraDistance} onChange={e => setCameraDistance(e.target.value)}>
                        <option value="AUTO">Tự động</option>
                        <option value="CLOSE_UP">Cận cảnh</option>
                        <option value="MEDIUM">Trung cảnh</option>
                        <option value="FULL">Toàn cảnh</option>
                    </select>
                </div>
                <div className="form-group" style={{marginBottom: 0}}>
                    <label htmlFor="img-ar">Tỷ lệ</label>
                    <select id="img-ar" className="select-css" value={aspectRatio} onChange={e => setAspectRatio(e.target.value)}>
                        <option value="AUTO">Tự động</option>
                        <option value="1:1">1:1 (Vuông)</option>
                        <option value="16:9">16:9 (Ngang)</option>
                        <option value="9:16">9:16 (Dọc)</option>
                        <option value="4:3">4:3 (Ngang)</option>
                        <option value="3:4">3:4 (Dọc)</option>
                    </select>
                </div>
             </div>

            <div className="form-group">
                 <div className="toggle-container" style={{marginBottom: '0.75rem'}}>
                    <span>Làm đẹp (Beauty Filter)</span>
                    <label className="toggle-switch">
                        <input type="checkbox" checked={beautyFilter} onChange={() => setBeautyFilter(p => !p)} />
                        <span className="slider"></span>
                    </label>
                </div>
                 <div className="toggle-container">
                    <span>Ánh sáng đều (Even Lighting)</span>
                    <label className="toggle-switch">
                        <input type="checkbox" checked={evenLighting} onChange={() => setEvenLighting(p => !p)} />
                        <span className="slider"></span>
                    </label>
                </div>
            </div>

            <button className="btn" onClick={handleSubmit} disabled={!description || isLoading}>
                {isLoading ? <span className="loader"></span> : 'Tạo Prompt Ảnh'}
            </button>
        </div>
    );
};
