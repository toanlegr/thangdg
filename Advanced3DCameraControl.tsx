
import React, { useState, useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const Interactive3DView = ({ subjectImage, azimuth, elevation, roll, magnification }: {
    subjectImage: string | null;
    azimuth: number;
    elevation: number;
    roll: number;
    magnification: number;
}) => {
    const mountRef = useRef<HTMLDivElement>(null);

    // Effect for scene setup (runs only once on mount)
    useEffect(() => {
        if (!mountRef.current) return;

        const currentMount = mountRef.current;
        
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(75, currentMount.clientWidth / currentMount.clientHeight, 0.1, 1000);
        camera.position.set(0, 0.5, 5);
        camera.lookAt(0, 0, 0);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
        renderer.setClearColor(0x000000, 0); // Transparent background
        currentMount.appendChild(renderer.domElement);
        
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.1;
        controls.minDistance = 2;
        controls.maxDistance = 15;
        controls.target.set(0, 0.5, 0); 
        
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
        scene.add(ambientLight);
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
        directionalLight.position.set(5, 10, 7.5);
        scene.add(directionalLight);
        
        const gridHelper = new THREE.GridHelper(10, 10, 0x444444, 0x444444);
        scene.add(gridHelper);
        
        const planeGeometry = new THREE.PlaneGeometry(2, 2);
        const planeMaterial = new THREE.MeshLambertMaterial({
            side: THREE.DoubleSide,
            transparent: true,
            color: 0xffffff,
            map: null,
        });
        const subjectPlane = new THREE.Mesh(planeGeometry, planeMaterial);
        scene.add(subjectPlane);

        const textureLoader = new THREE.TextureLoader();
        let currentTexture: THREE.Texture | null = null;
        
        const animate = () => {
            requestAnimationFrame(animate);
            controls.update();
            renderer.render(scene, camera);
        };
        animate();

        const handleResize = () => {
            if (!currentMount) return;
            camera.aspect = currentMount.clientWidth / currentMount.clientHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(currentMount.clientWidth, currentMount.clientHeight);
        };
        const resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(currentMount);
        
        const sceneUpdater = {
            updateImage: (imageUrl: string | null) => {
                if (imageUrl) {
                    textureLoader.load(imageUrl, (texture) => {
                        if (currentTexture) currentTexture.dispose();
                        currentTexture = texture;
                        const aspect = texture.image.width / texture.image.height;
                        subjectPlane.scale.set(aspect > 1 ? 2 : 2 * aspect, aspect > 1 ? 2 / aspect : 2, 1);
                        planeMaterial.map = texture;
                        planeMaterial.opacity = 1;
                        planeMaterial.needsUpdate = true;
                    });
                } else {
                    if (currentTexture) currentTexture.dispose();
                    currentTexture = null;
                    planeMaterial.map = null;
                    planeMaterial.opacity = 0.2;
                    planeMaterial.color.set(0x555555);
                    planeMaterial.needsUpdate = true;
                }
            },
            updateRotation: (az: number, el: number, rl: number, mag: number) => {
                subjectPlane.rotation.y = THREE.MathUtils.degToRad(-az);
                subjectPlane.rotation.x = THREE.MathUtils.degToRad(el);
                subjectPlane.rotation.z = THREE.MathUtils.degToRad(rl);
                // Map 0-100 magnification to a Z-position range like 7 (far) to 3 (close)
                camera.position.z = 7 - (mag / 100) * 4;
            }
        };

        (currentMount as any).sceneUpdater = sceneUpdater;
        
        // Cleanup function for when the component unmounts
        return () => {
            resizeObserver.disconnect();
            renderer.dispose();
            if (currentMount && currentMount.contains(renderer.domElement)) {
                currentMount.removeChild(renderer.domElement);
            }
        };

    }, []);

    // Effect for updating rotation and image based on prop changes
    useEffect(() => {
        if (mountRef.current && (mountRef.current as any).sceneUpdater) {
            const updater = (mountRef.current as any).sceneUpdater;
            updater.updateRotation(azimuth, elevation, roll, magnification);
            updater.updateImage(subjectImage);
        }
    }, [azimuth, elevation, roll, magnification, subjectImage]);
    
    return <div ref={mountRef} className="interactive-3d-canvas" style={{ background: 'radial-gradient(circle, #2d3748 0%, #1a202c 100%)' }} />;
};


export const Advanced3DCameraControl = ({ onGenerateView, error, setError }: {
    onGenerateView: (file: File, prompt: string) => Promise<string | null>;
    error: string | null;
    setError: (error: string | null) => void;
}) => {
    const [originalFile, setOriginalFile] = useState<File | null>(null);
    const [originalPreview, setOriginalPreview] = useState<string | null>(null);
    const [outputImage, setOutputImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    
    const [azimuth, setAzimuth] = useState(0); // -180 to 180
    const [elevation, setElevation] = useState(0); // -90 to 90
    const [roll, setRoll] = useState(0); // -45 to 45
    const [magnification, setMagnification] = useState(35); // 0 (far) to 100 (close)
    
    const [isBirdsEye, setIsBirdsEye] = useState(false);
    const [preBirdsEyeElevation, setPreBirdsEyeElevation] = useState(0);
    const [additionalInstructions, setAdditionalInstructions] = useState('');
    const [finalGeneratedPrompt, setFinalGeneratedPrompt] = useState<string | null>(null);
    
    useEffect(() => {
        return () => {
            if (originalPreview) URL.revokeObjectURL(originalPreview);
        };
    }, [originalPreview]);

    const handleReset = () => {
        setAzimuth(0);
        setElevation(0);
        setRoll(0);
        setMagnification(35);
        setIsBirdsEye(false);
        setAdditionalInstructions('');
    };

    const handleBirdsEyeToggle = () => {
        const nextValue = !isBirdsEye;
        setIsBirdsEye(nextValue);
        if (nextValue) {
            setPreBirdsEyeElevation(elevation);
            setElevation(90);
        } else {
            setElevation(preBirdsEyeElevation);
        }
    };
    
    // For AI Prompt (English)
    const getAzimuthDescEN = (val: number) => {
        const normVal = (((-val + 90) % 360) + 360) % 360;
        if (normVal >= 345 || normVal < 15) return 'front view';
        if (normVal < 75) return 'front-right angle view';
        if (normVal < 105) return 'right side view';
        if (normVal < 165) return 'rear-right angle view';
        if (normVal < 195) return 'rear view';
        if (normVal < 255) return 'rear-left angle view';
        if (normVal < 285) return 'left side view';
        return 'front-left angle view';
    };
    const getElevationDescEN = (val: number) => {
        if (val < -70) return "worm's-eye view"; if (val < -40) return 'extreme low-angle'; if (val < -15) return 'low-angle'; if (val <= 15) return 'eye-level'; if (val <= 40) return 'high-angle'; if (val <= 70) return 'extreme high-angle'; return "bird's-eye view";
    };
    const getMagnificationDescEN = (val: number) => {
        if (val < 15) return 'long shot'; if (val < 35) return 'full shot'; if (val < 65) return 'medium shot'; if (val < 85) return 'close-up shot'; return 'extreme close-up shot';
    };
    const getRollDescEN = (val: number) => {
      if (Math.abs(val) < 5) return 'Standard level frame.';
      const direction = val > 0 ? 'right' : 'left';
      return `The camera is tilted with a ${Math.abs(val)} degree dutch angle to the ${direction}.`;
    };

    const handleGenerate = async () => {
        if (!originalFile) return;

        setIsLoading(true);
        setOutputImage(null);
        setError(null);
        setFinalGeneratedPrompt(null);
        
        const elevationDirective = isBirdsEye
            ? `CAMERA ELEVATION: 90 DEGREES (NADIR PROJECTION FROM 90 DEGREES VERTICAL. DRONE CAMERA LOGIC ENABLED, EXTREME TOP-DOWN BIRD'S EYE VIEW).`
            : `CAMERA ELEVATION: ${elevation} DEGREES (${getElevationDescEN(elevation)}).`;

        const generationPrompt = `[!!!] CRITICAL SPATIAL DIRECTIVE: ENVIRONMENT_AWARE_SPATIAL_REPROJECTION.
PRESERVE BOTH THE CHARACTER AND THE ORIGINAL ENVIRONMENT FROM THE SOURCE IMAGE.
RE-PROJECT THE ENTIRE SCENE ACCORDING TO THESE COORDINATES:
- CAMERA AZIMUTH: ${Math.round(azimuth)} DEGREES (${getAzimuthDescEN(azimuth)}).
- ${elevationDirective}
- CAMERA ROLL: ${Math.round(roll)} DEGREES. ${getRollDescEN(roll)}
- SHOT TYPE: ${getMagnificationDescEN(magnification)}.

ADDITIONAL DIRECTIVES: ${additionalInstructions || 'None'}

Your task is to re-render the subject from this new virtual camera position, seamlessly integrated into the original, preserved background with realistic lighting and shadows.`;

        setFinalGeneratedPrompt(generationPrompt);
        const resultImage = await onGenerateView(originalFile, generationPrompt);
    
        if (resultImage) {
            setOutputImage(resultImage);
        }
        
        setIsLoading(false);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
         if (selectedFile && selectedFile.type.startsWith('image/')) {
            if (originalPreview) URL.revokeObjectURL(originalPreview);
            setOriginalFile(selectedFile);
            setOriginalPreview(URL.createObjectURL(selectedFile));
            setOutputImage(null);
            setError(null);
        } else if (selectedFile) {
            alert("Lỗi: Vui lòng chỉ tải lên file hình ảnh.");
        }
    };
    
    const handleDrop = (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile && droppedFile.type.startsWith('image/')) {
            if (originalPreview) URL.revokeObjectURL(originalPreview);
            setOriginalFile(droppedFile);
            setOriginalPreview(URL.createObjectURL(droppedFile));
            setOutputImage(null);
            setError(null);
        } else if (droppedFile) {
            alert("Lỗi: Vui lòng chỉ tải lên file hình ảnh.");
        }
    };
    
    const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };
    
    const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };
    
    const handleRemoveFile = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (originalPreview) URL.revokeObjectURL(originalPreview);
        setOriginalFile(null);
        setOriginalPreview(null);
        setOutputImage(null);
        setError(null);
    };

    return (
        <div className="camera-control-container">
            <div className="camera-control-column">
                <div className="card">
                     <div className="card-header"><h3>Hình Ảnh Đầu Vào</h3></div>
                    <input id="camera-file-input" type="file" accept="image/*" onChange={handleFileChange} style={{display: 'none'}}/>
                    {originalPreview ? (
                         <div className="builder-preview-container" style={{marginTop: 0}}>
                            <img src={originalPreview} alt="Đầu vào" className="media-preview" style={{maxHeight: '70vh'}}/>
                            <button className="remove-preview-btn" onClick={handleRemoveFile} title="Xóa ảnh">×</button>
                        </div>
                    ) : (
                        <label 
                            htmlFor="camera-file-input" 
                            className={`upload-area ${isDragging ? 'drag-over' : ''}`}
                            style={{minHeight: '300px'}}
                            onDrop={handleDrop} onDragOver={handleDragOver} onDragLeave={handleDragLeave} >
                           <svg className="upload-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5z" /></svg>
                           <p>Nhấn hoặc kéo-thả ảnh vào đây</p>
                        </label>
                    )}
                </div>
            </div>
            <div className="camera-control-column">
                <div className="card">
                    <div className="card-header">
                        <h3>Đạo Diễn Tọa Độ 360°</h3>
                        <div className="card-header-actions">
                            <button className="icon-btn" onClick={handleReset} title="Reset Tọa độ">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 11A8.1 8.1 0 0 0 4.5 9M4 5v4h4"/><path d="M4 13a8.1 8.1 0 0 0 15.5 2M20 19v-4h-4"/></svg>
                            </button>
                        </div>
                    </div>
                    <div className="interactive-3d-wrapper">
                        <Interactive3DView subjectImage={originalPreview} azimuth={azimuth} elevation={elevation} roll={roll} magnification={magnification} />
                    </div>
                    <div className="slider-controls">
                        <div className="slider-group">
                            <label htmlFor="azimuth-slider" className="slider-label">Azimuth</label>
                            <input id="azimuth-slider" type="range" min="-180" max="180" value={azimuth} onChange={(e) => setAzimuth(Number(e.target.value))} className="control-slider azimuth" />
                            <span className="slider-value">{Math.round(azimuth)}°</span>
                        </div>
                        <div className="slider-group">
                            <label htmlFor="elevation-slider" className="slider-label">Elevation</label>
                            <input id="elevation-slider" type="range" min="-90" max="90" value={elevation} onChange={(e) => setElevation(Number(e.target.value))} className="control-slider elevation" disabled={isBirdsEye} />
                            <span className="slider-value">{Math.round(elevation)}°</span>
                        </div>
                         <div className="slider-group">
                            <label htmlFor="roll-slider" className="slider-label">Roll</label>
                            <input id="roll-slider" type="range" min="-45" max="45" value={roll} onChange={(e) => setRoll(Number(e.target.value))} className="control-slider roll" />
                            <span className="slider-value">{Math.round(roll)}°</span>
                        </div>
                        <div className="slider-group">
                            <label htmlFor="magnification-slider" className="slider-label">Magnification</label>
                            <input id="magnification-slider" type="range" min="0" max="100" value={magnification} onChange={(e) => setMagnification(Number(e.target.value))} className="control-slider magnification" />
                            <span className="slider-value">{Math.round(magnification)}</span>
                        </div>
                    </div>
                     <div className="form-group">
                        <div className="toggle-container">
                            <label>Góc Nhìn Từ Trên Cao (Bird's Eye)</label>
                            <label className="toggle-switch">
                                <input type="checkbox" checked={isBirdsEye} onChange={handleBirdsEyeToggle} />
                                <span className="slider"></span>
                            </label>
                        </div>
                    </div>
                    <div className="form-group">
                        <label htmlFor="additional-instructions">Chỉ Thị Đạo Diễn Thêm</label>
                        <textarea id="additional-instructions" rows={2} value={additionalInstructions} onChange={e => setAdditionalInstructions(e.target.value)} placeholder="VD: góc máy phía dưới chụp lên" />
                    </div>
                    <button className="btn" onClick={handleGenerate} disabled={!originalFile || isLoading} style={{marginTop: '1rem'}}>
                        {isLoading ? <><span className="loader" /> Đang thực thi...</> : 'Thực Thi 360°'}
                    </button>
                </div>
            </div>
            <div className="camera-control-column">
                <div className="card output-card">
                    <div className="card-header">
                        <h3>Bộ Tạo Ảnh</h3>
                        <div className="card-header-actions">
                          {outputImage && 
                            <a href={outputImage} download="generated_image.png" className="icon-btn" title="Tải xuống">
                               <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                            </a>
                          }
                        </div>
                    </div>
                     <div className="output-view-area">
                        {isLoading && (<div className="output-placeholder"><span className="loader" />&nbsp;AI đang tái tạo góc nhìn...</div>)}
                        {error && !isLoading && (<div className="output-placeholder error">{error}</div>)}
                        {outputImage && !isLoading && (<img src={outputImage} alt="Góc nhìn được tạo" className="generated-view-image" />)}
                        {!outputImage && !isLoading && !error && (<div className="output-placeholder">Kết quả sẽ hiển thị ở đây</div>)}
                    </div>
                    {finalGeneratedPrompt && !isLoading && !error && (
                        <div className="final-prompt-display">
                            <div className="final-prompt-header">
                                {originalPreview && <img src={originalPreview} alt="input thumb" />}
                                <h4>Prompt Đã Tạo</h4>
                            </div>
                            <pre>{finalGeneratedPrompt}</pre>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};