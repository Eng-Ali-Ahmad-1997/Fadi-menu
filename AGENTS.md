# AGENTS — منيو مأكولات أطيب فادي (النسخة الثانية: fadi-menu-all)

## التشغيل على السيرفر
- الدومين: `https://fadi-menu-all.aliengineer.tech/` → nginx `fadi-menus` → `127.0.0.1:3001`
- الخدمة: `fadi-menu1.service` (WorkingDirectory `/opt/fadi-menu`, `PORT=3001`, `DATA_DIR=/var/lib/fadi-menu-all`)
- البيانات الحيّة: `/var/lib/fadi-menu-all/menu-data.json` + `uploads/` + `backups/` + `sessions.json`
  (خارج مجلد الكود حتى لا يمسحها أي `git pull`)
- نسخة احتياطية يومية 03:30: `fadi-menu-backup.service` → `/root/fadi-backups/data-*.tar.gz`
- اللوحة: `/admin/` — الدخول بكلمة مرور `settings.admin.password_sha256`

## قواعد مهمة
- `menu-data.json` يُقدَّم دائمًا من `DATA_DIR` وليس من مجلد الكود (يوجد نسخة قديمة في الريبو للطوارئ فقط).
- كل حفظ يحدّد `settings.updated_ts` من السيرفر؛ الصفحة تراقبه وتحدّث نفسها كل 60 ثانية.
- حراسات الحفظ: رفض منيو فاضي (`EMPTY_MENU_GUARD`)، ورفض الكتابة فوق نسخة أحدث (`x-base-ts` → `STALE_DATA`).
- الصور المرفوعة تُحفظ في `DATA_DIR/uploads` وتُقدَّم عبر `/uploads/...` (وأي `img/bb-*` قديم يُقرأ من مجلد الكود).

## QR
- `qr/make-qr.py` يولّد A6/A5 + نسخ bleed + PNG، والرابط المشفّر `https://is.gd/fadimenuall`
- الرابط القصير ضروري: بعض ماسحات أندرويد لا تعتبر نطاق `.tech` رابطًا.

## نشر التعديلات
```bash
sftp> put server.js|index.html|assets/app.js /opt/fadi-menu/...
systemctl restart fadi-menu1
```
