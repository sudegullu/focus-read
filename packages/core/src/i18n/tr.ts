import type { MessageKey } from "./en";

export const tr: Record<MessageKey, string> = {
  "panel.makeReadable": "Bu sayfayı okunur hale getir",
  "panel.tryAgain": "Tekrar dene",
  "panel.loading": "Sayfa okunuyor…",
  "panel.tldrHeading": "Özet",
  "panel.sectionsHeading": "Bölüm bölüm",
  "panel.keyPoints": "Önemli noktalar",
  "panel.readingTime": "{minutes} dk okuma",
  "panel.truncated": "Bu sayfa uzun, bu yüzden yalnızca ilk kısmı özetlendi.",

  "key.heading": "{provider} API anahtarını ekle",
  "key.description":
    "FocusRead kendi anahtarını kullanır. Ücretsiz bir anahtarı {url} adresinden alabilirsin.",
  "key.label": "API anahtarı",
  "key.save": "Anahtarı kaydet",
  "key.change": "API anahtarını değiştir",
  "key.storageNote":
    "Anahtarın yalnızca bu cihazdaki bu tarayıcıda saklanır ve yalnızca {provider} servisine gönderilir. Şifrelenmez.",
  "key.permissionDenied":
    "Anahtarını kullanmak için FocusRead'in {provider} ile bağlantı kurma iznine ihtiyacı var.",

  "error.no_key": "Başlamak için bir API anahtarı ekle.",
  "error.no_content": "Bu sayfada makale bulunamadı.",
  "error.page_unsupported":
    "FocusRead bu sayfayı okuyamıyor. Tarayıcı sayfaları ve eklenti mağazaları desteklenmez. Normal bir sayfada FocusRead araç çubuğu düğmesine tıkla, sonra tekrar dene.",
  "error.invalid_key":
    "API anahtarın kabul edilmedi. Kontrol edip yeniden kaydet.",
  "error.rate_limited":
    "Şu anda çok fazla istek var. Biraz bekle, sonra tekrar dene.",
  "error.rate_limited_wait":
    "Çok fazla istek var. {seconds} saniye sonra tekrar dene.",
  "error.quota_exceeded":
    "{provider} hesabının ücretsiz kredisi veya kotası bitti.",
  "error.model_unavailable":
    "FocusRead'in kullandığı yapay zekâ modeli artık {provider} üzerinde mevcut değil. Daha yeni bir model için FocusRead'i güncelle.",
  "error.input_too_long": "Bu sayfa yapay zekâ modeli için çok uzun.",
  "error.invalid_output":
    "Yapay zekâ yanıtı beklenmeyen bir biçimde geldi. Tekrar dene.",
  "error.timeout":
    "{provider} yanıt vermekte çok gecikti. Yoğun olabilir; biraz sonra tekrar dene.",
  "error.network":
    "{provider} servisine ulaşılamadı. Bağlantını kontrol et, sonra tekrar dene.",
  "error.connection_lost": "FocusRead içindeki bağlantı kesildi. Tekrar dene.",
  "error.unknown": "Bir şeyler ters gitti. Tekrar dene.",
};
