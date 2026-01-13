

import React from 'react';

export const IntroductionTab = ({ onStart }: { onStart: () => void }) => {
    return (
        <div className="intro-container">
            <div className="intro-header">
                <a href="https://me.momo.vn/donateThangDG" target="_blank" rel="noopener noreferrer" title="Ủng hộ tác giả qua Momo">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M20 3H4v10c0 2.21 1.79 4 4 4h6c2.21 0 4-1.79 4-4v-3h2c1.11 0 2-.9 2-2V5c0-1.11-.89-2-2-2zm0 5h-2V5h2v3zM4 19h16v2H4z"/></svg>
                    <span>Nếu thấy hữu ích hãy mời Thắng ly cafe nhé!!!</span>
                </a>
            </div>

            <h2 className="intro-main-title">Chào mừng đến với AIO Tool AI Pro!</h2>
            <p className="intro-subtitle">Bộ công cụ toàn diện giúp bạn sáng tạo, phân tích và tối ưu hóa nội dung media với sức mạnh của Trí tuệ Nhân tạo.</p>
            
            <div className="feature-grid">
                <div className="feature-card">
                    <div className="feature-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.898 20.553L16.5 21.75l-.398-1.197a3.375 3.375 0 00-2.456-2.456L12.75 18l1.197-.398a3.375 3.375 0 002.456-2.456L16.5 14.25l.398 1.197a3.375 3.375 0 002.456 2.456L20.25 18l-1.197.398a3.375 3.375 0 00-2.456 2.456z" /></svg>
                    </div>
                    <h3>Prompt Studio</h3>
                    <p>Phân tích media để tạo prompt hoặc xây dựng prompt chuyên nghiệp cho video & hình ảnh với các tùy chọn chuyên sâu về phong cách, góc máy, và hiệu ứng.</p>
                </div>
                <div className="feature-card">
                    <div className="feature-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9" /></svg>
                    </div>
                    <h3>Advanced Tools</h3>
                    <p>Trải nghiệm công cụ điều khiển camera 3D để tái tạo ảnh từ góc nhìn mới, và studio thời trang ảo để thử đồ cho người mẫu một cách chân thực.</p>
                </div>
                <div className="feature-card">
                     <div className="feature-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.602-3.751m-.228-4.014A11.959 11.959 0 0012 2.75a11.959 11.959 0 00-8.528 3.5M12 6.75v5.25l4.5 2.25" /></svg>
                    </div>
                    <h3>Violation Check</h3>
                    <p>Phân tích media theo thuật toán của các nền tảng phổ biến, chấm điểm rủi ro, dự đoán khả năng lên xu hướng và đưa ra gợi ý cải thiện cụ thể.</p>
                </div>
            </div>

            <div className="intro-cta-container">
                <button className="btn" onClick={onStart} style={{width: 'auto', padding: '1rem 2rem', fontSize: '1.1rem'}}>
                    Bắt đầu Sáng tạo
                </button>
                <a href="https://docs.google.com/document/d/1IyGcTFY4lXMvyTyzxW8Gp70aoTiCUK8E/edit?usp=drivesdk&ouid=103348598887754742427&rtpof=true&sd=true" target="_blank" rel="noopener noreferrer" className="btn" style={{width: 'auto', padding: '1rem 2rem', fontSize: '1.1rem', textDecoration: 'none'}}>
                    Hướng Dẫn Sử Dụng
                </a>
            </div>

            <div className="intro-author-section">
                <h4>Thông tin Tác giả & Hỗ trợ</h4>
                 <div className="author-links">
                    <a href="https://www.facebook.com/kentrung22" target="_blank" rel="noopener noreferrer" title="Facebook">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.04c-5.52 0-10 4.48-10 10s4.48 10 10 10 10-4.48 10-10-4.48-10-10-10zm2.24 10.95h-1.61v4.86h-2.11v-4.86H9.24V9.61h1.28V8.65c0-1.03.49-2.61 2.61-2.61h1.44v1.34h-.95c-.31 0-.75.16-.75.82v1.41h1.72l-.23 1.34z"/></svg>
                    </a>
                    <a href="tel:0388888214" title="Phone">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M6.62 10.79a15.45 15.45 0 006.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>
                    </a>
                    <a href="#" onClick={(e) => {e.preventDefault(); alert("Hỗ trợ kỹ thuật: 038.8888.214 (Trung)");}} title="Support">
                       <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                    </a>
                 </div>
            </div>
        </div>
    );
};

export const FullScreenMessage = ({ title, message, icon }: { title: string; message: string; icon?: React.ReactNode }) => (
    <div className="fullscreen-message">
        {icon && <div className="fullscreen-message-icon">{icon}</div>}
        <h2 className="fullscreen-message-title">{title}</h2>
        <p className="fullscreen-message-text">{message}</p>
    </div>
);

export const ModelSelectionPopup = ({ onSelect }: { onSelect: (plan: 'free' | 'pro') => void }) => {
    return (
        <div className="popup-overlay">
            <div className="popup-content card">
                <h2>Chọn Nền tảng AI</h2>
                <p className="popup-subtitle">Chọn phiên bản Gemini bạn muốn sử dụng cho toàn bộ ứng dụng.</p>
                <div className="plan-selection">
                    <div className="plan-card" onClick={() => onSelect('free')}>
                        <h3>Free</h3>
                        <p>Sử dụng <strong>Gemini 2.5 Flash</strong> cho hình ảnh và <strong>3.0 Flash</strong> cho văn bản. Tối ưu cho tốc độ và hiệu quả, phù hợp cho các tác vụ hàng ngày.</p>
                        <button className="btn">Chọn Bản Free</button>
                    </div>
                    <div className="plan-card" onClick={() => onSelect('pro')}>
                        <h3>Pro</h3>
                        <p>Sử dụng <strong>Gemini 3.0 Pro</strong> cho cả văn bản và hình ảnh. Cung cấp chất lượng vượt trội, khả năng xử lý phức tạp và kết quả chuyên nghiệp.</p>
                        <button className="btn pro">Chọn Bản Pro</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// FIX: Added `onGoBack` prop to allow returning to the model selection screen, resolving a TypeScript error.
export const ApiKeyPrompt = ({ onSelectKey, onGoBack }: { onSelectKey: () => void; onGoBack: () => void; }) => (
    <div className="fullscreen-message">
        <div className="fullscreen-message-icon">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
            </svg>
        </div>
        <h2 className="fullscreen-message-title">Yêu cầu API Key</h2>
        <p className="fullscreen-message-text" style={{ maxWidth: '550px' }}>
            Các tính năng Pro (như tạo video với Veo, ảnh chất lượng cao) yêu cầu sử dụng API Key từ dự án Google Cloud của riêng bạn đã bật thanh toán (billing).
            <br />
            <strong style={{ color: 'var(--text-primary-color)', marginTop: '0.75rem', display: 'inline-block' }}>
                Lưu ý: Bạn sẽ trả phí sử dụng API trực tiếp cho Google, không phải cho nhà phát triển ứng dụng này.
            </strong>
            <br />
            <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer" style={{ marginTop: '0.5rem', display: 'inline-block' }}>Tìm hiểu thêm về thanh toán.</a>
        </p>
        <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <button className="btn" style={{ width: 'auto' }} onClick={onSelectKey}>
                Chọn API Key
            </button>
            <button onClick={onGoBack} style={{ background: 'none', border: 'none', color: 'var(--text-secondary-color)', cursor: 'pointer', textDecoration: 'underline', marginTop: '1rem' }}>
                Quay lại
            </button>
        </div>
    </div>
);
