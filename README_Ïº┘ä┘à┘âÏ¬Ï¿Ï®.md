# مكتبة الكتب (library.html) — Obtiko

## أين توجد الملفات
- ملفات PDF في مستودع `obtiko-files`، ورابطه الأساسي `FILES_BASE` في `library-books.js`.
- الأغلفة في مجلد `covers/` داخل المستودع نفسه، وكل غلاف يحمل اسم ملف PDF الخاص به (مثل `book.pdf` ← `covers/book.jpg`).
- الامتداد الأساسي `COVER_EXT` (حاليًا jpg)، وتُجرَّب أيضًا png وwebp وjpeg.
- استثناء: «تأشيرة النجاح - الجزء الثالث» يحدد غلافه بحقل `coverImage` باسم `success-visa-part3-cover.png`.

## إضافة كتاب
1. ارفع ملف PDF إلى `obtiko-files`.
2. ارفع غلافه إلى `covers/` بنفس الاسم.
3. أضف عنصرًا إلى `LIBRARY_BOOKS` (`title` / `subject` / `level` / `pdf: FILES_BASE + "name.pdf"`).

## طريقة العمل
- `library.js`: البطاقات والبحث والتصفية والترتيب.
- إن لم يوجد غلاف جاهز يُولَّد من PDF عبر pdf.js (الصفحة `coverPage`).
- القراءة بالقارئ الموحّد `reader.js`، والتنزيل عبر `downloadTopic`.
- تنسيقات المكتبة مضمّنة داخل `library.html`.
