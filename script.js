// Doğum günleri verilerini tarayıcının localStorage'dan yükler; yoksa boş dizi başlatır
let birthdays = [];
try {
    const savedBirthdays = JSON.parse(localStorage.getItem('birthdays'));
    // Kayıtlı veri bir dizi değilse boş liste kullanır
    birthdays = Array.isArray(savedBirthdays) ? savedBirthdays : [];
} catch (e) {
    // Bozuk kayıt olursa uygulamanın çökmesini engeller
    birthdays = [];
}

// Yeni kayıtlar için benzersiz ID üretmek amacıyla sayaç başlatır
let nextBirthdayId = Date.now();

// Sayfadaki HTML elementlerini JavaScript'e çeker
const form = document.getElementById('birthdayForm'); // Ekleme formu
const nameInput = document.getElementById('name'); // isim input alanı
const dateInput = document.getElementById('date'); // tarih input alanı
const birthdayList = document.getElementById('birthdayList'); // kayıt listesi alanı
const reminderList = document.getElementById('reminderList'); // hatırlatma listesi alanı
const emptyMsg = document.getElementById('emptyMsg'); // "kayıt yok" mesajı
const showPassed = document.getElementById('showPassed'); // geçenleri göster onay kutusu
const sortSelect = document.getElementById('sortSelect'); // sıralama seçme kutusu

// Form gönderildiğinde yeni doğum kaydı ekler
form.addEventListener('submit', function(e) {
    e.preventDefault(); // Sayfanın yenilenmesini (formun submit olmasını) engeller

    const name = nameInput.value.trim(); // Girilen ismi alır, baştaki/sondaki boşlukları temizler
    const date = dateInput.value; // Seçilen tarihi alır (YYYY-AA-GG formatında)

    if (!name || !date) return; // İsim veya tarih boşsa işlem durur

    const parts = date.split('-'); // Tarihi parçalar: [yıl, ay, gün]
    const monthDay = parts[1] + '-' + parts[2]; // Sadece ay-gün saklar (her yıl tekrar ettiği için yıl gerekmez)

    const newBirthday = {
        id: nextBirthdayId++, // Benzersiz ID için her kayıtta bir artan sayacı kullanır
        name: name, // Kişinin adı
        date: monthDay // Saklanan "AA-GG" tarihi
    };

    birthdays.push(newBirthday); // Yeni kaydı listenin sonuna ekler
    saveBirthdays(); // Güncellenmiş listeyi localStorage'a kaydeder
    render(); // Ekrandaki listeleri yeniden çizer
    form.reset(); // Formu temizler
    nameInput.focus(); // İmleci tekrar isim alanına odaklar
});

// Mevcut listenin tamamını localStorage'a JSON olarak kaydeder
function saveBirthdays() {
    localStorage.setItem('birthdays', JSON.stringify(birthdays)); // Diziyi metne çevirip kaydeder
}

// Belirli bir kaydı ID'sine göre listeden siler
function deleteBirthday(id) {
    birthdays = birthdays.filter(b => b.id !== id); // ID'si eşleşmeyenleri tutar, eşleşeni çıkarır
    saveBirthdays(); // Yeni haliyle kaydeder
    render(); // Ekranı günceller
}

// Belirtilen yıl için doğum günü tarihini oluşturur
function dateInYear(year, month, day) {
    const date = new Date(year, month - 1, day); // Ay 0'dan başladığı için 1 çıkarılır

    // 29 Şubat artık yıl olmayan yıllarda 1 Mart'a kaymasın, ayın son günü kabul edilsin
    if (date.getMonth() !== month - 1) {
        return new Date(year, month, 0);
    }

    return date;
}

// Bir tarih için "bu yılki" doğum gününü oluşturur
function thisYearDate(month, day) {
    const now = new Date(); // Şu anki tarih
    return dateInYear(now.getFullYear(), month, day); // Bu yılki tarihi döndürür
}

// Seçilen doğum gününe kaç gün kaldığını hesaplar
function daysUntil(month, day) {
    const now = new Date(); // Şimdi
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); // Bugünün başlangıcı (00:00)
    let target = thisYearDate(month, day); // Önce bu yılki tarihi hedef alır

    // Eğer bu yılki doğum günü zaten geçtiyse, hedefi gelecek yıla kaydırır
    if (target < today) {
        target = dateInYear(now.getFullYear() + 1, month, day);
    }

    const diff = target - today; // İki tarih arasındaki farkı milisaniye cinsinden hesaplar
    return Math.round(diff / (1000 * 60 * 60 * 24)); // Farkı güne çevirir (yaz saati geçişlerine karşı yuvarlar)
}

// Doğum yılı bu yıl mı geçti kontrol eder (geçmiş kayıtları gizlemek için)
function isPassedThisYear(month, day) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); // Bugünün başlangıcı
    return thisYearDate(month, day) < today; // Bugünkü doğum günü geçmiş sayılmaz
}

// Kalan gün sayısını kullanıcıya anlaşılır bir metne çevirir
function daysLabel(days) {
    if (days === 0) return 'Bugün 🎉';
    if (days === 1) return 'Yarın';
    return days + ' gün sonra';
}

// İsimlerdeki HTML karakterlerini kaçırarak zararlı kod çalışmasını engeller
function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function(char) {
        const chars = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        };
        return chars[char];
    });
}

// Ekrandaki her iki listeyi de çizen ana fonksiyon
function render() {
    const now = new Date(); // Şu anki tarih
    const showAll = showPassed.checked; // "Geçenleri de göster" seçili mi?

    // Sıralama seçimine göre kopyayı oluşturur ve sıralar
    const sorted = [...birthdays].sort((a, b) => {
        if (sortSelect.value === 'name') {
            return a.name.localeCompare(b.name, 'tr'); // İsme göre A-Z alfabetik sıralama (Türkçe uyumlu)
        }

        // Tarihe göre: yaklaşanlar önce (kalan gün sayısına göre sıralar)
        const [am, ad] = a.date.split('-').map(Number); // A'nın ay ve günü sayıya çevrildi
        const [bm, bd] = b.date.split('-').map(Number); // B'nin ay ve günü sayıya çevrildi
        return daysUntil(am, ad) - daysUntil(bm, bd); // Küçükten büyüğe sıralar
    });

    // ---------- Kayıtlı Doğum Günleri listesi ----------
    birthdayList.innerHTML = ''; // Önceki içeriği temizler
    let visibleCount = 0; // Ekranda gösterilen kayıt sayısı

    sorted.forEach(b => {
        const [m, d] = b.date.split('-').map(Number); // Kayıtın ay ve gününü sayıya çevirir
        const days = daysUntil(m, d); // Kalan gün sayısı

        // Eğer "geçenleri göster" seçili değilse ve bu yılki tarih geçtiyse, bu kaydı atlar
        if (!showAll && isPassedThisYear(m, d)) return;

        visibleCount++; // Görünen kayıt sayısını artırır
        const el = document.createElement('div'); // Yeni bir liste ögesi oluşturur
        el.className = 'birthday-item'; // CSS sınıfı atar

        el.innerHTML = `
            <div class="item-info">
                <div class="item-name">${escapeHtml(b.name)}</div> <!-- Kişinin ismini gösterir -->
                <div class="item-date">${d}/${m}</div> <!-- Gün/Ay formatında tarihi gösterir -->
            </div>
            <div class="item-days">${daysLabel(days)}</div> <!-- Doğum güne kalan günü gösterir -->
            <button class="delete-btn" onclick="deleteBirthday(${b.id})">Sil</button> <!-- Kaydı silen buton -->
        `;
        birthdayList.appendChild(el); // Oluşturulan ögeyi listeye ekler
    });

    // Hiç görünen kayıt yoksa boş mesajı gösterir
    if (visibleCount === 0) {
        emptyMsg.textContent = birthdays.length === 0
            ? 'Henüz kayıtlı doğum günü yok.'
            : 'Geçen doğum günleri gizli. Göstermek için yukarıdaki kutuyu işaretleyin.';
        emptyMsg.style.display = 'block';
    } else {
        emptyMsg.style.display = 'none'; // Kayıt varsa mesajı gizler
    }

    // ---------- Yaklaşan Hatırlatmalar listesi ----------
    reminderList.innerHTML = ''; // Önceki içeriği temizler

    // Sonraki 30 gün içinde olan doğum günlerini filtreler
    const upcoming = sorted.filter(b => {
        const [m, d] = b.date.split('-').map(Number);
        const days = daysUntil(m, d);
        return days >= 0 && days <= 30; // Bugünden itibaren 30 gün içinde olanlar
    });

    if (upcoming.length === 0) {
        reminderList.innerHTML = '<div class="empty">Yaklaşan doğum günü yok.</div>'; // Hatırlatma yoksa mesaj
    } else {
        upcoming.forEach(b => {
            const [m, d] = b.date.split('-').map(Number);
            const days = daysUntil(m, d);

            const el = document.createElement('div'); // Hatırlatma ögesi oluşturur
            el.className = 'reminder-item'; // CSS sınıfı atar
            el.innerHTML = `
                <div class="item-info">
                    <div class="item-name">🎉 ${escapeHtml(b.name)}</div> <!-- Emoji ile birlikte ismi gösterir -->
                    <div class="item-date">${d}/${m} - ${daysLabel(days)}</div> <!-- Tarih ve kalan günü gösterir -->
                </div>
            `;
            reminderList.appendChild(el); // Hatırlatma ögesini listeye ekler
        });
    }
}

// Ayarlar değiştiğinde ekranı yeniden çizer
showPassed.addEventListener('change', render); // Onay kutusu değişince çalışır
sortSelect.addEventListener('change', render); // Sıralama değişince çalışır

// Sayfa ilk açıldığında listeyi çizer
render(); // Başlangıç çizimi
