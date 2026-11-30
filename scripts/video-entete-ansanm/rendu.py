import asyncio, subprocess, os
from playwright.async_api import async_playwright
FPS, T = 30, 10
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for nom, w, h, crf in [('mobile', 780, 600, 27), ('large', 1920, 560, 28)]:
            pg = await b.new_page(viewport={'width': w, 'height': h})
            await pg.goto(f'file:///tmp/video/scene.html?w={w}&h={h}')
            await pg.wait_for_timeout(800)
            tmp = f'/tmp/video/entete-{nom}.tmp.mp4'
            ff = subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-',
                '-c:v','libx264','-preset','veryfast','-crf',str(crf),'-pix_fmt','yuv420p','-movflags','+faststart','-an',tmp], stdin=subprocess.PIPE)
            for i in range(FPS*T):
                await pg.evaluate(f'render({i/FPS})')
                ff.stdin.write(await pg.screenshot(type='jpeg', quality=92))
            ff.stdin.close(); ff.wait()
            if ff.returncode == 0: os.replace(tmp, f'/tmp/video/entete-{nom}.mp4')
            await pg.evaluate('render(0)')
            await pg.screenshot(path=f'/tmp/video/entete-{nom}.jpg', type='jpeg', quality=82)
        await b.close()
asyncio.run(main())
