const CACHE_NAME = 'geebak_cache_v1';

// كل المكتبات والملفات المهمة اللي محتاجينها عشان التطبيق يشتغل 100% أوفلاين
const CACHE_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    'https://fonts.googleapis.com/css2?family=Almarai:wght@400;700;800&family=Tajawal:wght@400;500;700&display=swap',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
    'https://cdn.tailwindcss.com/',
    'https://cdn.jsdelivr.net/npm/sweetalert2@11',
    'https://cdn.jsdelivr.net/npm/chart.js',
    'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js',
    'https://cdn.jsdelivr.net/npm/dayjs@1/dayjs.min.js',
    'https://cdn.jsdelivr.net/npm/dayjs@1/plugin/isSameOrAfter.js',
    'https://cdn.jsdelivr.net/npm/dayjs@1/plugin/isoWeek.js',
    'https://cdn.jsdelivr.net/npm/dayjs@1/locale/ar.js',
    // مهمة جداً: ضفناها هنا عشان لو اليوزر أوفلاين وجه ينزل فاتورة، تلاقي المكتبة جاهزة في الكاش
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js' 
];

// صفحة الطوارئ لو حصل خطأ والمستخدم أوفلاين والكاش فاضي
const FALLBACK_HTML = `
<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>أوفلاين يا ريس</title>
<style>body{background:#0F111A;color:#fff;font-family:'Tajawal',sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0;text-align:center;}h1{color:#00E676;}p{color:#9CA3AF;}</style>
</head><body><h1>أنت أوفلاين دلوقتي 📴</h1><p>مفيش نت، بس متقلقش، جيبك بيشتغل أوفلاين.<br>اعمل ريفرش للصفحة وهتفتح معاك.</p>
<button onclick="location.reload()" style="padding:12px 24px;background:#00E676;color:#0F111A;border:none;border-radius:12px;font-weight:bold;cursor:pointer;margin-top:20px;">حاول تاني</button></body></html>`;

// 1. التسطيب (Install)
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('SW: جاري تكييش الملفات الأساسية...');
                return cache.addAll(CACHE_ASSETS);
            })
            .then(() => self.skipWaiting())
    );
});

// 2. التفعيل (Activate) وتنظيف الكاش القديم
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cache) => {
                    if (cache !== CACHE_NAME) {
                        console.log('SW: بننضف الكاش القديم...', cache);
                        return caches.delete(cache);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

// 3. اصطياد الطلبات (Fetch)
self.addEventListener('fetch', (event) => {
    const req = event.request;
    const url = new URL(req.url);

    // لو الطلب رايح لمكتبة CDN (Cache First)
    if (url.origin !== location.origin || req.url.includes('html2canvas')) {
        event.respondWith(
            caches.match(req).then((cachedRes) => {
                if (cachedRes) return cachedRes; // رجع من الكاش فوراً
                return fetch(req).then((networkRes) => {
                    // كاش حي للطلبات الجديدة زي ملفات woff2 بتاعة الخطوط
                    if (req.method === 'GET') {
                        const resClone = networkRes.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
                    }
                    return networkRes;
                }).catch(() => {
                    console.warn('SW: مفيش نت والمكتبة دي مش في الكاش:', req.url);
                });
            })
        );
        return;
    }

    // لو الطلب للصفحة نفسها (Network First, fallback to Cache)
    event.respondWith(
        fetch(req).then((networkRes) => {
            const resClone = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
            return networkRes;
        }).catch(() => {
            console.log('SW: مفيش نت، هنجيب من الكاش.');
            return caches.match(req).then((cachedRes) => {
                return cachedRes || caches.match('/') || new Response(FALLBACK_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
            });
        })
    );
});