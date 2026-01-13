
import React, { useState, useEffect, useRef } from 'react';

export const MultiVideoDisplay = ({ videoUrls, script }: { videoUrls: string[], script: any }) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const videoRef = useRef<HTMLVideoElement>(null);

    const handleVideoEnded = () => {
        if (currentIndex < videoUrls.length - 1) {
            setCurrentIndex(currentIndex + 1);
        }
    };

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.play().catch(e => console.error("Autoplay was prevented:", e));
        }
    }, [currentIndex]);
    
    // Cleanup blob URLs on unmount
    useEffect(() => {
        return () => {
            videoUrls.forEach(url => URL.revokeObjectURL(url));
        }
    }, [videoUrls]);

    const activePromptData = script.prompts?.[currentIndex];

    return (
        <div className="multi-video-player">
            <div className="video-header">
                <h4>Phân cảnh {currentIndex + 1} / {videoUrls.length}</h4>
                <a href={videoUrls[currentIndex]} download={`scene_${currentIndex + 1}.mp4`} className="icon-btn" title="Tải xuống cảnh này">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                </a>
            </div>
            <video
                ref={videoRef}
                key={currentIndex}
                src={videoUrls[currentIndex]}
                controls
                onEnded={handleVideoEnded}
                className="main-video-player"
                playsInline
            />
            {activePromptData && (
                <div className="prompt-context">
                    <p><strong>Gợi ý Prompt:</strong> {activePromptData['PROMPT TIẾNG VIỆT'] || activePromptData['FINAL PROMPT'].split(' --no ')[0]}</p>
                </div>
            )}
             <div className="thumbnail-strip">
                {videoUrls.map((url, index) => (
                    <div key={index} className={`thumbnail-item ${index === currentIndex ? 'active' : ''}`} onClick={() => setCurrentIndex(index)}>
                        <video src={url} className="thumbnail-video" preload="metadata" muted playsInline />
                        <span>Cảnh {index + 1}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};