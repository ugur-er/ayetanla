#!/usr/bin/env python3
"""Ayetanla'nın gerçek Android uygulaması üzerinde uçtan uca testi.

Mağazaya yüklenecek AAB'den üretilen APK'ları bağlı emülatöre/telefona kurar
ve uygulamayı kullanıcı gibi kullanır: ekranı `uiautomator` ile okur, düğmelere
dokunur, her adımda ekran görüntüsü alır. Yalnızca Python standart kitaplığı
ve `adb` gerekir.

Kullanım:
  python3 scripts/android-test/run.py --new yeni.apks --old eski.apks \\
      --bundletool bundletool.jar --aab yeni.aab --out sonuc
  python3 scripts/android-test/run.py --static yeni.aab     # cihazsız denetim

Emülatör dili İngilizce (en-US) varsayılır; dil seçimi de böylece sınanır.
"""
import argparse
import json
import os
import re
import struct
import subprocess
import sys
import time
import traceback
import xml.etree.ElementTree as ET
import zipfile
import zlib

PKG = "app.ayetanla.quran"
ALLOWED_PERMISSIONS = {
    "android.permission.INTERNET",
    f"{PKG}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION",
}
PAGE_16K = 16384


class Failure(Exception):
    pass


# ---------------------------------------------------------------- adb

def adb(*args, timeout=60, check=False, binary=False):
    p = subprocess.run(["adb", *args], capture_output=True, timeout=timeout)
    if check and p.returncode != 0:
        raise Failure(f"adb {' '.join(args)}: {p.stderr.decode(errors='replace')[:300]}")
    return p.stdout if binary else p.stdout.decode("utf-8", errors="replace")


def sh(cmd, timeout=60):
    return adb("shell", cmd, timeout=timeout)


# ---------------------------------------------------------------- ekran okuma

class Node:
    def __init__(self, el):
        self.text = (el.get("text") or el.get("content-desc") or "").strip()
        self.desc = (el.get("content-desc") or "").strip()
        self.clickable = el.get("clickable") == "true" and el.get("enabled") != "false"
        self.pkg = el.get("package") or ""
        x1, y1, x2, y2 = map(int, re.findall(r"-?\d+", el.get("bounds") or "[0,0][0,0]"))
        self.x1, self.y1, self.x2, self.y2 = x1, y1, x2, y2
        # Dokunulabilir kutunun içindeki bütün yazılar
        texts = [(d.get("text") or "").strip() for d in el.iter("node")]
        self.inner = " ".join(t for t in texts if t)

    @property
    def center(self):
        return (self.x1 + self.x2) // 2, (self.y1 + self.y2) // 2

    @property
    def visible(self):
        return self.x2 > self.x1 and self.y2 > self.y1


def parse_dump(xml):
    start, end = xml.find("<?xml"), xml.rfind("</hierarchy>")
    if start < 0 or end < 0:
        return None
    root = ET.fromstring(xml[start:end + len("</hierarchy>")])
    return [n for n in (Node(el) for el in root.iter("node")) if n.visible]


def clean(text):
    """Simge yazı tipinin özel karakterlerini atar, kesme işaretini eşitler."""
    return re.sub(r"[-]", "", text).replace("’", "'").strip().lower()


class App:
    def __init__(self, out):
        self.out = out
        self.shots = 0
        sh("settings put global hide_error_dialogs 1")
        size = re.findall(r"(\d+)x(\d+)", sh("wm size"))
        self.w, self.h = map(int, size[-1]) if size else (1080, 2400)

    def refresh_size(self):
        self.w, self.h = map(int, re.findall(r"(\d+)x(\d+)", sh("wm size"))[-1])

    def nodes(self):
        for _ in range(6):
            sh("uiautomator dump /sdcard/ui.xml >/dev/null 2>&1")
            nodes = parse_dump(sh("cat /sdcard/ui.xml"))
            if nodes is not None:
                # Emülatörün kendi uygulamaları donarsa çıkan uyarıyı kapat
                wait = next((n for n in nodes if clean(n.text) == "wait"), None)
                stuck = next((n for n in nodes if "isn't responding" in clean(n.text)), None)
                if stuck and "ayetanla" not in clean(stuck.text) and wait:
                    sh("input tap %d %d" % wait.center)
                    time.sleep(2)
                    continue
                return nodes
            time.sleep(1)
        raise Failure("ekran okunamadı (uiautomator)")

    def shot(self, name):
        self.shots += 1
        path = os.path.join(self.out, f"{self.shots:02d}-{name}.png")
        with open(path, "wb") as f:
            f.write(adb("exec-out", "screencap", "-p", binary=True))

    def find(self, text, nodes=None, exact=True):
        want = clean(text)
        for n in nodes if nodes is not None else self.nodes():
            have = clean(n.text)
            if have == want or (not exact and want in have):
                return n
        return None

    def wait(self, *texts, timeout=40, exact=True):
        """Verilen yazılardan biri görünene kadar bekler."""
        end = time.time() + timeout
        seen = []
        while time.time() < end:
            nodes = self.nodes()
            for text in texts:
                n = self.find(text, nodes, exact)
                if n:
                    return n
            seen = [n.text for n in nodes if n.text]
            time.sleep(0.7)
        raise Failure(f"görünmedi: {' / '.join(texts)} — ekranda: {seen[:14]}")

    def tap_node(self, n, pause=0.9):
        sh("input tap %d %d" % n.center)
        time.sleep(pause)

    def tap(self, *texts, timeout=40, exact=True, pause=0.9):
        self.tap_node(self.wait(*texts, timeout=timeout, exact=exact), pause)

    def swipe_up(self):
        sh(f"input swipe {self.w // 2} {int(self.h * .72)} {self.w // 2} {int(self.h * .36)} 300")
        time.sleep(0.7)

    def scroll_to(self, *texts, tries=10, exact=True):
        for _ in range(tries):
            nodes = self.nodes()
            for text in texts:
                n = self.find(text, nodes, exact)
                # Sekme çubuğunun altında kalan düğmeye basma
                if n and n.center[1] < self.h * .9:
                    return n
            self.swipe_up()
        raise Failure(f"kaydırınca da bulunamadı: {' / '.join(texts)}")

    def home(self):
        """Uygulamayı baştan açar, gerekirse tanıtımı geçer; Bugün ekranında bırakır."""
        self.stop()
        self.launch()
        n = self.wait("Skip", "Geç", "Today", "Bugün", "Continue reading", "Okumaya devam", timeout=150)
        if clean(n.text) in ("skip", "geç"):
            self.tap_node(n, 2)
            self.wait("Today", "Bugün", "Continue reading", "Okumaya devam", timeout=60)

    def system_locale(self, locale):
        """Telefonun dilini değiştirir (root'lu emülatör gerekir) ve arayüzü yeniden başlatır."""
        adb("root")
        time.sleep(3)
        adb("wait-for-device", timeout=60)
        sh(f"setprop persist.sys.locale {locale}; setprop sys.boot_completed 0; stop; start")
        end = time.time() + 180
        while time.time() < end:
            if sh("getprop sys.boot_completed").strip() == "1":
                break
            time.sleep(2)
        else:
            raise Failure("emülatör dil değişiminden sonra açılmadı")
        time.sleep(12)
        sh("wm dismiss-keyguard; input keyevent 82")
        time.sleep(2)

    def back(self):
        sh("input keyevent 4")
        time.sleep(1.2)

    def launch(self):
        sh(f"am start -W -n {PKG}/.MainActivity")

    def stop(self):
        sh(f"am force-stop {PKG}")

    def foreground(self):
        m = re.search(r"(?:topResumedActivity|mResumedActivity|ResumedActivity)[^\n]*? ([\w.]+)/", sh("dumpsys activity activities"))
        return m.group(1) if m else ""

    def tab(self, name):
        """Alt sekme çubuğundaki sekmeye basar (aynı yazı ekranda da olabilir)."""
        cands = [n for n in self.nodes() if clean(n.text) == clean(name)]
        if not cands:
            raise Failure(f"sekme yok: {name}")
        self.tap_node(max(cands, key=lambda n: n.center[1]), 1.5)


# ---------------------------------------------------------------- piksel okuma

def png_rows(data):
    """8 bit RGB/RGBA PNG'yi (screencap çıktısı) satırlara açar: (bpp, satırlar)."""
    pos, idat = 8, b""
    width = bpp = 0
    while pos < len(data):
        size, kind = struct.unpack_from(">I4s", data, pos)
        body = data[pos + 8:pos + 8 + size]
        if kind == b"IHDR":
            width, _, _, color = struct.unpack_from(">IIBB", body)
            bpp = {2: 3, 6: 4}[color]
        elif kind == b"IDAT":
            idat += body
        pos += size + 12
    raw, stride, prev, rows = zlib.decompress(idat), width * bpp, bytearray(width * bpp), []
    for at in range(0, len(raw), stride + 1):
        f, line = raw[at], bytearray(raw[at + 1:at + 1 + stride])
        if f == 1:
            for i in range(bpp, stride):
                line[i] = (line[i] + line[i - bpp]) & 255
        elif f == 2:
            line = bytearray((a + b) & 255 for a, b in zip(line, prev))
        elif f == 3:
            for i in range(stride):
                line[i] = (line[i] + (((line[i - bpp] if i >= bpp else 0) + prev[i]) >> 1)) & 255
        elif f == 4:
            for i in range(stride):
                a, b, c = (line[i - bpp] if i >= bpp else 0), prev[i], (prev[i - bpp] if i >= bpp else 0)
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                line[i] = (line[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        rows.append(line)
        prev = line
    return bpp, rows


def strip_contrast(png, top, bottom):
    """Ekranın [top, bottom) şeridindeki en açık ve en koyu renk arasındaki kontrast."""
    def lum(px):
        c = [v / 255 for v in px]
        c = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    bpp, rows = png_rows(png)
    seen = {bytes(row[i:i + 3]) for row in rows[top:bottom:2] for i in range(0, len(row), bpp * 2)}
    lums = [lum(px) for px in seen]
    return (max(lums) + 0.05) / (min(lums) + 0.05)


# ---------------------------------------------------------------- cihazsız denetim

def elf_min_align(data):
    """64 bit ELF'in LOAD bölümlerinin en küçük hizası; 32 bitte None."""
    if data[:4] != b"\x7fELF" or data[4] != 2:
        return None
    off, = struct.unpack_from("<Q", data, 32)
    size, count = struct.unpack_from("<HH", data, 54)
    aligns = []
    for i in range(count):
        p = off + i * size
        if struct.unpack_from("<I", data, p)[0] == 1:
            aligns.append(struct.unpack_from("<Q", data, p + 48)[0])
    return min(aligns) if aligns else None


def static_checks(aab):
    """AAB'nin mimarileri ve Google Play'in 16 KB bellek sayfası şartı."""
    z = zipfile.ZipFile(aab)
    libs = [n for n in z.namelist() if n.startswith("base/lib/") and n.endswith(".so")]
    abis = sorted({n.split("/")[2] for n in libs})
    bad = []
    for n in libs:
        if n.split("/")[2] in ("arm64-v8a", "x86_64"):
            align = elf_min_align(z.read(n))
            if align is not None and align < PAGE_16K:
                bad.append(f"{n.split('/', 2)[2]} ({align})")
    return abis, bad


# ---------------------------------------------------------------- senaryolar

class Suite:
    def __init__(self, args):
        self.args = args
        self.app = App(args.out)
        self.results = []

    def run(self, name, fn):
        print(f"\n=== {name}", flush=True)
        started = time.time()
        try:
            note, ok = fn() or "", True
        except Exception as e:  # bir senaryo düşse de diğerleri koşulsun
            ok, note = False, f"{e}"
            traceback.print_exc()
            try:
                self.app.shot("HATA-" + re.sub(r"\W+", "-", name)[:40])
            except Exception:
                pass
        self.results.append({"name": name, "ok": ok, "note": note, "seconds": round(time.time() - started)})
        print(("GEÇTİ" if ok else "KALDI"), name, note, flush=True)

    def install(self, apks):
        p = subprocess.run(["java", "-jar", self.args.bundletool, "install-apks", f"--apks={apks}"],
                           capture_output=True, text=True, timeout=400)
        if p.returncode != 0:
            raise Failure("kurulamadı: " + (p.stderr or p.stdout)[-400:])

    def version(self):
        m = re.search(r"versionCode=(\d+)", sh(f"dumpsys package {PKG}"))
        return int(m.group(1)) if m else 0

    # --- 1. Eski sürümden güncelleme: ilerleme ve dil korunmalı
    def upgrade(self):
        a = self.app
        adb("uninstall", PKG)
        self.install(self.args.old)
        old = self.version()
        a.launch()
        a.tap("Devam", timeout=150)
        a.tap("Devam")
        a.tap("Başla")
        a.tap("Geç")
        a.wait("Göreve başla", timeout=60)
        a.shot(f"guncelleme-once-v{old}")
        a.tap("Göreve başla")
        for _ in range(3):
            a.tap("Anlamı görmek için dokun")
            a.tap("İyi")
        a.back()
        before = self.card_count()
        a.shot("guncelleme-once-kartlar")
        a.stop()

        self.install(self.args.new)
        new = self.version()
        if new <= old:
            raise Failure(f"sürüm artmadı: {old} → {new}")
        a.launch()
        # Cihaz İngilizce; dil ayarı kayıtlı olmayan eski kullanıcı Türkçe kalmalı
        a.wait("Okumaya devam", timeout=150)
        a.shot(f"guncelleme-sonra-v{new}")
        after = self.card_count()
        a.shot("guncelleme-sonra-kartlar")
        if before != after:
            raise Failure(f"kart sayısı değişti: {before} → {after}")
        return f"sürüm {old} → {new}; {after} kart ve Türkçe arayüz korundu"

    def card_count(self):
        self.app.tab("Kartlarım")
        n = self.app.wait("Kartlar ·", exact=False, timeout=40)
        return int(re.search(r"(\d+)\s*$", n.text).group(1))

    # --- 2. Temiz kurulum, internetsiz: tanıtım ve cihaz dili
    def fresh_offline(self):
        a = self.app
        a.stop()
        sh(f"pm clear {PKG}")
        sh("cmd connectivity airplane-mode enable")
        time.sleep(2)
        a.launch()
        a.wait("Start with the most frequent words", timeout=150)
        a.shot("tanitim-1")
        a.tap("Continue")
        a.wait("See the word in a verse")
        a.shot("tanitim-2")
        a.tap("Continue")
        a.wait("Five minutes a day")
        a.shot("tanitim-3")
        a.tap("Start")
        a.wait("You have 2 steps today.", exact=False, timeout=60)
        a.shot("bugun-ilk")
        return "uçak modunda açıldı, dil cihazdan (İngilizce) seçildi"

    # --- 3. Tek düğmeli gün: tekrar → âyet turu → Gün tamam
    def day_flow(self):
        a = self.app
        a.tap("Start")
        a.wait("Show meaning", timeout=60)
        a.shot("kart-on")
        a.tap("Show meaning")
        a.wait("Didn't know")
        a.shot("kart-arka")
        missed = True
        a.tap("Didn't know")
        cards = 1
        for _ in range(40):
            n = a.wait("Show meaning", "Session complete", timeout=30)
            if clean(n.text) == "session complete":
                break
            a.tap_node(n, 0.6)
            a.tap("Knew it", pause=0.6)
            cards += 1
        else:
            raise Failure("tekrar oturumu bitmedi")
        a.shot("oturum-bitti")
        if missed and cards != 11:
            raise Failure(f"'Didn't know' denen kart geri gelmeliydi: 11 beklenirken {cards} kart")
        a.tap("Continue")

        rounds = self.play_round(stop="Day complete!")
        a.shot("gun-tamam")
        a.tap("Back to home")
        a.wait("One more round", timeout=30)
        a.wait("Day complete", exact=False)
        a.shot("bugun-tamam")
        return f"{cards} kart (1'i yeniden soruldu), {rounds} soruluk tur, Gün tamam"

    def play_round(self, stop):
        """Turu ilk seçenekle cevaplayarak bitirir; `stop` yazısı çıkınca durur."""
        a = self.app
        answered, questions, idle = False, 0, 0
        for _ in range(140):
            nodes = a.nodes()
            if a.find(stop, nodes):
                return questions
            go = a.find("Continue", nodes) or a.find("See result", nodes)
            if go and go.center[1] < a.h * .97:
                a.tap_node(go, 1.0)
                answered, idle = False, 0
                continue
            if not answered:
                opts = [n for n in nodes if n.clickable and n.inner and n.y1 > a.h * .3 and (n.x2 - n.x1) > a.w * .6]
                if opts:
                    if questions == 0:
                        a.shot("tur-soru")
                    a.tap_node(opts[0], 0.8)
                    if questions == 0:
                        a.shot("tur-cevap")
                    answered, questions, idle = True, questions + 1, 0
                    continue
            a.swipe_up()
            idle += 1
            if idle > 8:
                raise Failure(f"tur ilerlemiyor; ekranda: {[n.text for n in nodes if n.text][:12]}")
        raise Failure("tur bitmedi")

    # --- 4. Geri tuşu: Gün tamam'dan sonra uygulamadan çıkmalı
    def back_leaves_app(self):
        a = self.app
        a.back()
        time.sleep(1)
        top = a.foreground()
        if top == PKG:
            a.shot("geri-tusu")
            raise Failure("geri tuşu uygulamadan çıkmadı (üst üste ikinci ana ekran)")
        return f"geri tuşu uygulamadan çıktı ({top})"

    # --- 5. Kapatıp açınca durum korunmalı
    def restart_keeps_state(self):
        a = self.app
        a.stop()
        a.launch()
        a.wait("One more round", timeout=90)
        a.scroll_to("Your progress")
        a.shot("ilerleme-karti")
        return "gün tamam ve ilerleme korundu"

    # --- 6. Diğer ekranlar
    def other_screens(self):
        a = self.app
        a.home()
        a.tab("Practice")
        a.wait("What would you like to practise?")
        a.shot("pratik")
        for title, inside, name in [
            ("Find in the verse", "Fill the Arabic blank", "ayette-bul"),
            ("Root family", "Start root round", "kok-ailesi"),
            ("Particles", "Start particle round", "edatlar"),
            ("Quiz", "Quiz from my cards", "quiz"),
        ]:
            a.tap(title)
            a.wait(inside, timeout=40)
            a.shot(name)
            a.back()
            a.wait("What would you like to practise?")
        a.tab("My cards")
        a.wait("Cards ·", exact=False)
        a.shot("kartlarim")
        a.tap("All words")
        a.wait("Search words")
        # Listenin başı edatlar ve eklenmiş kelimelerdir; eklenebilen ilkine in
        add = a.scroll_to("Add")
        a.shot("tum-kelimeler")
        a.tap_node(add, 1.5)
        a.back()
        a.wait("Cards · 11", timeout=30)
        a.tab("Read")
        a.tap("The Cow", timeout=40)
        time.sleep(3)
        a.shot("oku-sure")
        a.back()
        return "Pratik, 4 tur girişi, Kartlarım, Tüm kelimeler ve Oku açıldı"

    # --- 7. Ayarlar: gece teması ve Türkçe
    def settings(self):
        a = self.app
        a.home()
        a.tab("Settings")
        a.tap("Dark")
        a.shot("ayarlar-gece")
        a.tap("Türkçe")
        a.wait("Ayarlar")
        a.tab("Bugün")
        a.wait("Okumaya devam")
        a.shot("bugun-gece-turkce")
        return "gece teması ve Türkçe anında uygulandı"

    # --- 8. Türkçe telefonda ilk açılış
    def turkish_phone(self):
        a = self.app
        a.stop()
        a.system_locale("tr-TR")
        locale = sh("getprop persist.sys.locale").strip()
        sh(f"pm clear {PKG}")
        a.launch()
        n = a.wait("En sık geçen kelimelerle başla", "Start with the most frequent words", timeout=150)
        a.shot("turkce-telefon-tanitim")
        if "start" in clean(n.text):
            raise Failure(f"telefon dili {locale} iken uygulama İngilizce açıldı")
        return f"telefon dili {locale}: uygulama Türkçe açıldı"

    # --- 9. Küçük ekran + büyük yazı: düğmeler ekranda kalmalı
    def small_screen(self):
        a = self.app
        a.stop()
        sh("wm size 720x1280")
        sh("wm density 320")
        sh("settings put system font_scale 1.3")
        time.sleep(3)
        a.refresh_size()
        try:
            sh(f"pm clear {PKG}")
            a.launch()
            for title in ("En sık geçen kelimelerle başla", "Kelimeyi âyette gör"):
                a.wait(title, timeout=90)
                a.shot("kucuk-ekran-" + str(a.shots))
                a.tap("Devam")
            a.wait("Her gün 5 dakika")
            a.tap("Başla")
            a.wait("Bugün", exact=False)
            n = a.wait("Başla", timeout=60)
            a.shot("kucuk-ekran-bugun")
            if n.y2 > a.h:
                raise Failure("Başla düğmesi ekranın dışında")
            a.tap_node(n)
            a.tap("Anlamı göster", timeout=60)
            yes = a.wait("Bildim")
            a.shot("kucuk-ekran-kart")
            if yes.y2 > a.h:
                raise Failure("Bildim düğmesi ekranın dışında")
        finally:
            a.stop()
            sh("wm size reset")
            sh("wm density reset")
            sh("settings put system font_scale 1.0")
            time.sleep(3)
            a.refresh_size()
        return "360×640 dp ve 1,3 kat yazıda düğmeler ekranda"

    # --- 10. Kamera çentiği: içerik altında kalmamalı
    def cutout(self):
        a = self.app
        overlay = "com.android.internal.display.cutout.emulation.tall"
        sh(f"cmd overlay enable {overlay}")
        time.sleep(4)
        try:
            a.home()
            brand = a.wait("Ayetanla", timeout=60)
            heights = [int(x) for x in re.findall(r"type=statusBars[^\n]*?frame=\[0,0\]\[\d+,(\d+)\]", sh("dumpsys window"))]
            bar = max(heights) if heights else 0
            a.shot("kamera-centigi")
            if brand.y1 < bar:
                raise Failure(f"başlık durum çubuğunun altında: {brand.y1} < {bar}")
        finally:
            sh(f"cmd overlay disable {overlay}")
            time.sleep(3)
        return f"başlık {brand.y1}px'te, durum çubuğu {bar}px"

    # --- 10b. Üç düğmeli gezinme çubuğu iki temada da görünmeli
    def navigation_buttons(self):
        a = self.app
        sh("cmd overlay enable com.android.internal.systemui.navbar.threebutton")
        time.sleep(4)
        a.home()
        found = []
        for names, label in ((("Light", "Gündüz"), "gunduz"), (("Dark", "Gece"), "gece")):
            a.tab("Ayarlar")
            a.tap(*names)
            time.sleep(1.5)
            a.tab("Bugün")
            time.sleep(1)
            a.shot(f"gezinme-dugmeleri-{label}")
            png = adb("exec-out", "screencap", "-p", binary=True)
            density = int(re.findall(r"(\d+)", sh("wm density"))[-1])
            # Çubuk 48 dp; üst kenarındaki sekme yazılarını dışarıda bırak
            ratio = strip_contrast(png, a.h - int(40 * density / 160), a.h - int(6 * density / 160))
            found.append(f"{label} {ratio:.1f}")
            if ratio < 3:
                raise Failure(f"{label} temasında gezinme düğmeleri seçilmiyor (kontrast {ratio:.1f}, en az 3)")
        return "kontrast: " + ", ".join(found)

    # --- 11. Rastgele kullanım (Google'ın ön yayın robotuna benzer)
    def monkey(self):
        a = self.app
        a.home()
        out = sh(f"monkey -p {PKG} -s 42 --throttle 120 --pct-syskeys 0 --pct-anyevent 0 -v 4000", timeout=900)
        if "CRASH" in out or "NOT RESPONDING" in out:
            raise Failure("rastgele kullanımda çöktü: " + out[-600:])
        a.shot("rastgele-sonrasi")
        return "4.000 rastgele dokunuşta çökme ya da donma yok"

    # --- 12. Mağaza şartları
    def store_rules(self):
        dump = sh(f"dumpsys package {PKG}")
        requested = re.search(r"requested permissions:\n((?:\s{6,}\S+.*\n)+)", dump)
        perms = {line.strip().split(":")[0] for line in requested.group(1).splitlines()} if requested else set()
        extra = perms - ALLOWED_PERMISSIONS
        target = int(re.search(r"targetSdk=(\d+)", dump).group(1))
        abis, bad = static_checks(self.args.aab)
        problems = []
        if extra:
            problems.append(f"fazla izin: {sorted(extra)}")
        if target < 36:
            problems.append(f"targetSdk {target}")
        if bad:
            problems.append(f"16 KB hizasız: {bad[:6]}")
        if problems:
            raise Failure("; ".join(problems))
        return f"izinler: {', '.join(sorted(p.split('.')[-1] for p in perms))}; targetSdk {target}; {'/'.join(abis)}; 16 KB uyumlu"

    # --- 13. Açılış süresi ve bellek
    def performance(self):
        a = self.app
        times = []
        for _ in range(3):
            a.stop()
            time.sleep(1)
            m = re.search(r"TotalTime: (\d+)", sh(f"am start -W -n {PKG}/.MainActivity"))
            if m:
                times.append(int(m.group(1)))
            time.sleep(3)
        mem = re.search(r"TOTAL PSS:\s+(\d+)", sh(f"dumpsys meminfo {PKG}"))
        return f"soğuk açılış {min(times)}–{max(times)} ms, bellek {int(mem.group(1)) // 1024 if mem else '?'} MB (emülatörde)"

    # --- 14. Bütün test boyunca çökme günlüğü
    def crash_log(self):
        log = adb("logcat", "-d", "-v", "brief", timeout=120)
        with open(os.path.join(self.args.out, "logcat.txt"), "w") as f:
            f.write(log)
        crash = adb("logcat", "-d", "-b", "crash", timeout=60)
        if PKG in crash:
            raise Failure("çökme kaydı var:\n" + crash[:1200])
        if re.search(rf"ANR in {re.escape(PKG)}", log):
            raise Failure("uygulama dondu (ANR)")
        js = sorted({line for line in log.splitlines() if re.match(r"E/ReactNativeJS", line)})
        if js:
            raise Failure("JavaScript hatası: " + " | ".join(js[:4]))
        return "çökme, donma ve JavaScript hatası yok"

    def all(self):
        adb("logcat", "-G", "16M")
        adb("logcat", "-c")
        if self.args.old:
            self.run("Eski sürümden güncelleme", self.upgrade)
        else:
            self.install(self.args.new)
        self.run("Temiz kurulum, internetsiz", self.fresh_offline)
        self.run("Günün akışı baştan sona", self.day_flow)
        self.run("Geri tuşu", self.back_leaves_app)
        self.run("Kapatıp yeniden açma", self.restart_keeps_state)
        self.run("Diğer ekranlar", self.other_screens)
        self.run("Gece teması ve dil değişimi", self.settings)
        self.run("Türkçe telefonda ilk açılış", self.turkish_phone)
        self.run("Küçük ekran, büyük yazı", self.small_screen)
        self.run("Kamera çentiği", self.cutout)
        self.run("Gezinme düğmeleri", self.navigation_buttons)
        self.run("Rastgele kullanım", self.monkey)
        self.run("Mağaza şartları", self.store_rules)
        self.run("Açılış süresi ve bellek", self.performance)
        self.run("Çökme günlüğü", self.crash_log)
        sh("cmd connectivity airplane-mode disable")

        with open(os.path.join(self.args.out, "results.json"), "w") as f:
            json.dump(self.results, f, ensure_ascii=False, indent=2)
        api = sh("getprop ro.build.version.sdk").strip()
        rows = [f"## Android uygulama testi (API {api})", "", "| Test | Sonuç | Not |", "|---|---|---|"]
        for r in self.results:
            note = r["note"].replace("\n", " ").replace("|", "/")[:400]
            rows.append(f"| {r['name']} | {'✅' if r['ok'] else '❌'} | {note} |")
        report = "\n".join(rows) + "\n"
        with open(os.path.join(self.args.out, "report.md"), "w") as f:
            f.write(report)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
                f.write(report)
        print("\n" + report)
        return all(r["ok"] for r in self.results)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--static", metavar="AAB", help="yalnızca cihazsız denetim")
    ap.add_argument("--new", help="test edilecek sürümün .apks dosyası")
    ap.add_argument("--old", help="güncelleme testi için önceki sürümün .apks dosyası")
    ap.add_argument("--aab", help="test edilecek sürümün AAB dosyası")
    ap.add_argument("--bundletool")
    ap.add_argument("--out", default="android-test-sonuc")
    args = ap.parse_args()
    if args.static:
        abis, bad = static_checks(args.static)
        print("mimariler:", ", ".join(abis))
        print("16 KB hizasız:", bad or "yok")
        sys.exit(1 if bad else 0)
    os.makedirs(args.out, exist_ok=True)
    sys.exit(0 if Suite(args).all() else 1)


if __name__ == "__main__":
    main()
