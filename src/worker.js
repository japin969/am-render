import puppeteer from '@cloudflare/puppeteer';

export default {
  async fetch(request, env) {
    const { searchParams } = new URL(request.url);
    const presetUrl = searchParams.get('preset');

    if (!presetUrl) {
      return new Response('Parameter ?preset= wajib diisi dengan URL preset.', { status: 400 });
    }

    let browser;
    try {
      browser = await puppeteer.launch(env.MYBROWSER);
      const page = await browser.newPage();

      const targetUrl = `https://am.zervida.my.id/runtime/preset.html?mode=instant&alight=${encodeURIComponent(presetUrl)}`;
      await page.goto(targetUrl, { waitUntil: 'networkidle0', timeout: 60000 });

      const videoBase64 = await page.evaluate(async () => {
        const originalCreateObjectURL = URL.createObjectURL;
        URL.createObjectURL = function (blob) {
          if (blob && blob.type && blob.type.startsWith('video/')) {
            window.__videoBlob = blob;
            return 'about:blank';
          }
          return originalCreateObjectURL.call(URL, blob);
        };

        const start = Date.now();
        while (!window.__videoBlob && Date.now() - start < 30000) {
          await new Promise(r => setTimeout(r, 500));
        }
        if (!window.__videoBlob) throw new Error('Video tidak terdeteksi dalam batas waktu.');

        const reader = new FileReader();
        return new Promise((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result.split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(window.__videoBlob);
        });
      });

      const binary = atob(videoBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      return new Response(bytes, {
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Disposition': 'attachment; filename="render.mp4"',
        },
      });
    } catch (err) {
      return new Response(`Render gagal: ${err.message}`, { status: 500 });
    } finally {
      if (browser) await browser.close();
    }
  },
};
