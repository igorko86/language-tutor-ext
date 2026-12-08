import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';

function MicPermissionPage() {
    const [status, setStatus] = useState('Запитуємо доступ до мікрофона...');

    useEffect(() => {
        navigator.mediaDevices
            .getUserMedia({ audio: true })
            .then((stream) => {
                stream.getTracks().forEach((track) => track.stop());
                setStatus('✅ Доступ надано! Цю вкладку можна закрити і повернутися в панель розширення.');
                setTimeout(() => window.close(), 1500);
            })
            .catch(() => {
                setStatus('❌ Доступ відхилено. Натисніть іконку замка/налаштувань зліва від адресного рядка і дозвольте мікрофон.');
            });
    }, []);

    return <h3 style={{ textAlign: 'center', padding: '20px' }}>{status}</h3>;
}

ReactDOM.createRoot(document.getElementById('root')!).render(<MicPermissionPage />);
