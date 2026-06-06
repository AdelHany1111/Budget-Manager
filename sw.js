const CACHE_NAME = 'geebak_cache_v1';

// هنحط هنا كل الملفات والمكتبات اللي التطبيق بيستخدمها عشان تتكيش أول ما يفتح
const CACHE_ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './icon-192.png',
    './icon-512.png',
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
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
];

// مرحلة التثبيت: كاش كل الأساسيات
self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Service Worker: بيكيش الملفات...');
                return cache.addAll(CACHE_ASSETS);
            })
            .then(() => self.skipWaiting())
    );
});

// مرحلة التفعيل: مسح أي كاش قديم لو غيرنا رقم الإصدار
self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cache => {
                    if (cache !== CACHE_NAME) {
                        console.log('Service Worker: بيمسح الكاش القديم');
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    return self.clients.claim();
});

// استراتيجية التعامل مع الطلبات (النت والكاش)
self.addEventListener('fetch', (e) => {
    // لو بيطلب الصفحة الرئيسية، هنجرب النت الأول عشان التحديثات، لو مفيش هنجيبها من الكاش
    if (e.request.mode === 'navigate' || e.request.url.includes('index.html')) {
        e.respondWith(
            fetch(e.request).catch(() => caches.match('./index.html'))
        );
    } else {
        // أي حاجة تانية (صور، سكريبتات، خطوط): هندور في الكاش الأول، لو مش موجودة نجيبها من النت ونكيشها للمستقبل
        e.respondWith(
            caches.match(e.request).then(cachedResponse => {
                return cachedResponse || fetch(e.request).then(response => {
                    // كاش ديناميكي للملفات الجديدة (زي ملفات الخطوط اللي الـ CSS بيطلبها)
                    if (e.request.url.startsWith('http')) {
                        const responseClone = response.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put(e.request, responseClone));
                    }
                    return response;
                }).catch(() => {
                    // لو فشل يجيبها ومفيش نت، نتجاهل عشان التطبيق ميكراشش
                    console.log('Service Worker: مفيش نت ومش لاقي الملف في الكاش', e.request.url);
                });
            })
        );
    }
});