import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';

function App() {
  const imageState = useState(null);
  const image = imageState[0];
  const setImage = imageState[1];

  const loadingState = useState(false);
  const loading = loadingState[0];
  const setLoading = loadingState[1];

  const errorState = useState('');
  const error = errorState[0];
  const setError = errorState[1];

  const resultState = useState(null);
  const result = resultState[0];
  const setResult = resultState[1];

  const copiedState = useState('');
  const copied = copiedState[0];
  const setCopied = copiedState[1];

  const handleImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setResult(null);

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 768;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setImage(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const copyText = (val, label) => {
    if (!val || val === '---') return;
    navigator.clipboard.writeText(val);
    setCopied(label);
    setTimeout(() => setCopied(''), 1500);
  };

  const analyzeChart = async () => {
    if (!image) {
      setError('Vui lòng chọn ảnh biểu đồ MT5 trước khi phân tích.');
      return;
    }

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.GEMINI_API_KEY;
    if (!apiKey) {
      setError('Lỗi: Chưa cấu hình biến VITE_GEMINI_API_KEY trên Vercel.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    const vnTime = new Date().toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });
    const prompt = `Giờ VN hiện tại: ${vnTime}. Phân tích ảnh biểu đồ MT5 XAUUSD khung M15 theo thuật toán Sniper V4.0:
- Phiên Á (06:00-13:30): Lọc chặt, thân nến đóng ngoài Bollinger Bands(20,2), RSI(14) cắt vượt MA(9) & MA(21) vùng 40-62 (Mua) / 38-60 (Bán).
- Phiên Âu (14:00-18:30): Breakout chuẩn, RSI(14) vùng 52-68 (Mua) / 32-48 (Bán), MA(9) cắt dốc theo chiều lệnh.
- Phiên Mỹ (19:30-23:30): Momentum mạnh, nới RSI(14) lên 28-72, ưu tiên bắt nhịp hồi nông quanh đường giữa BB(20).

BẮT BUỘC trả về duy nhất 1 dòng văn bản ngăn cách bằng dấu | theo đúng thứ tự 9 phần (nếu BỎ QUA thì Entry/SL/TP1/TP2 điền ---):
PHIÊN | ĐIỂM (X/100) | QUYẾT ĐỊNH (CHỜ BUY LIMIT / CHỜ SELL LIMIT / BỎ QUA) | ENTRY | SL | TP1 | TP2 | MỐC HỦY KÈO | LÝ DO KỸ THUẬT NGẮN`;

    try {
      const base64Data = image.split(',')[1];
      const host = 'https://' + 'generativelanguage.' + 'googleapis.com';
      const path = '/v1beta/models/gemini-2.5-flash:generateContent?key=';
      const endpoint = host + path + apiKey;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: 'image/jpeg', data: base64Data } }
            ]
          }],
          generationConfig: { temperature: 0.2 }
        })
      });

      const data = await res.json();
      if (!res.ok || data?.error) {
        const msg = data?.error?.message || JSON.stringify(data?.error || 'Lỗi gọi Gemini API');
        throw new Error(String(msg));
      }

      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const parts = rawText.split('|').map(s => s.trim());

      if (parts.length >= 9) {
        setResult({
          session: parts[0],
          score: parts[1],
          decision: parts[2],
          entry: parts[3],
          sl: parts[4],
          tp1: parts[5],
          tp2: parts[6],
          cancel: parts[7],
          reason: parts[8]
        });
      } else {
        setResult({
          session: 'M15',
          score: '---',
          decision: 'KẾT QUẢ PHÂN TÍCH',
          entry: '---',
          sl: '---',
          tp1: '---',
          tp2: '---',
          cancel: 'Xem chi tiết bên dưới',
          reason: rawText
        });
      }
    } catch (err) {
      setError(String(err?.message || 'Lỗi kết nối mạng, vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  };

  const isBuy = result?.decision?.toUpperCase().includes('BUY');
  const isSell = result?.decision?.toUpperCase().includes('SELL');

  return (
    <div className="min-h-screen max-w-md mx-auto p-4 pb-10 space-y-4">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-amber-400">AI VÀNG SNIPER V4.0</h1>
          <p className="text-xs text-zinc-400">XAUUSD M15 • Độc lập MT5 • Siêu tốc</p>
        </div>
        <span className="text-xs px-2.5 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30 font-medium">
          Clean Build
        </span>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-3 space-y-3">
        <label className="block w-full cursor-pointer border-2 border-dashed border-zinc-700 hover:border-amber-500/60 rounded-lg p-3 text-center transition">
          <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
          {image ? (
            <img src={image} alt="MT5 Chart" className="max-h-48 mx-auto rounded object-contain" />
          ) : (
            <div className="py-4 text-sm text-zinc-400">
              <p className="text-amber-400 font-semibold mb-1">+ Chạm để chọn ảnh biểu đồ MT5</p>
              <p className="text-xs text-zinc-500">Hỗ trợ BB(20,2) & RSI(14) + MA(9)/MA(21)</p>
            </div>
          )}
        </label>

        <button
          type="button"
          onClick={analyzeChart}
          disabled={loading}
          className="w-full py-3.5 rounded-xl font-bold text-sm uppercase tracking-wide bg-amber-400 hover:bg-amber-300 text-zinc-950 disabled:opacity-50 transition shadow-lg shadow-amber-500/10"
        >
          {loading ? 'Đang quét tọa độ Sniper...' : 'Phân tích biểu đồ MT5 ngay'}
        </button>
      </div>

      {error && (
        <div className="bg-red-950/60 border border-red-500/50 text-red-200 text-xs p-3 rounded-xl">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-3">
          <div className={`p-4 rounded-xl border ${
            isBuy ? 'bg-emerald-950/40 border-emerald-500/50' :
            isSell ? 'bg-rose-950/40 border-rose-500/50' :
            'bg-zinc-900 border-zinc-700'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-xs text-zinc-400 block">{result.session}</span>
                <span className={`text-lg font-extrabold ${
                  isBuy ? 'text-emerald-400' : isSell ? 'text-rose-400' : 'text-amber-400'
                }`}>
                  {result.decision}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs text-zinc-400 block">Điểm chất lượng</span>
                <span className="text-base font-bold text-white">{result.score}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div
                onClick={() => copyText(result.entry, 'entry')}
                className="bg-zinc-950/80 border border-zinc-800 p-2 rounded-lg cursor-pointer active:scale-95"
              >
                <span className="text-[10px] text-zinc-400 block">ENTRY {copied === 'entry' && '✓'}</span>
                <span className="text-sm font-bold text-amber-400">{result.entry}</span>
              </div>
              <div
                onClick={() => copyText(result.sl, 'sl')}
                className="bg-zinc-950/80 border border-zinc-800 p-2 rounded-lg cursor-pointer active:scale-95"
              >
                <span className="text-[10px] text-zinc-400 block">SL {copied === 'sl' && '✓'}</span>
                <span className="text-sm font-bold text-rose-400">{result.sl}</span>
              </div>
              <div
                onClick={() => copyText(result.tp1, 'tp')}
                className="bg-zinc-950/80 border border-zinc-800 p-2 rounded-lg cursor-pointer active:scale-95"
              >
                <span className="text-[10px] text-zinc-400 block">TP1 / TP2 {copied === 'tp' && '✓'}</span>
                <span className="text-xs font-bold text-emerald-400">{result.tp1} / {result.tp2}</span>
              </div>
            </div>
          </div>

          <div className="bg-zinc-900 border border-amber-500/30 p-3 rounded-xl">
            <span className="text-xs font-bold text-amber-400 block mb-1">MỐC HỦY KÈO (ANTI-FAKEOUT)</span>
            <p className="text-xs text-zinc-200 leading-relaxed">{result.cancel}</p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 p-3 rounded-xl">
            <span className="text-xs font-bold text-zinc-400 block mb-1">LÝ DO KỸ THUẬT (BB + RSI/MA)</span>
            <p className="text-xs text-zinc-300 leading-relaxed">{result.reason}</p>
          </div>
        </div>
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
