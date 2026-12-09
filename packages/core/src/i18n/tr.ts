import type { MessageKey } from "./en";

export const tr: Record<MessageKey, string> = {
  "panel.openSettings": "Ayarları aç",
  "panel.settings": "Ayarlar",
  "panel.alwaysSite": "{site} sitesini her zaman okunur yap",
  "panel.alwaysSiteHelp":
    "Bu panel açıkken, bu sitedeki sayfalar açtığın anda özetlenir. Chrome yalnızca bu site için izin isteyecek.",
  "panel.alwaysSiteDenied":
    "Chrome {site} için izin vermedi, bu yüzden eklenmedi.",
  "panel.aiNeedsKey":
    "Yapay zekâ özeti de almak için ayarlardan {provider} API anahtarını ekle. Aşağıdaki okuma görünümü anahtarsız da çalışır.",
  "panel.fullText": "Tam metin",
  "panel.refresh": "Yeniden özetle",
  "panel.progressLabel": "Okuma ilerlemesi",
  "panel.onPage": "Sayfada",
  "panel.ruler": "Okuma cetveli",
  "panel.focusMode": "Odak modu",
  "panel.onPageHelp":
    "Fareyle üzerinde durduğun satır ya da paragraf dışında sayfayı karartır. Kapatmak için sayfada Esc tuşuna bas.",
  "panel.actionItemsHeading": "Yapılacaklar",
  "panel.keyTermsHeading": "Önemli terimler",
  "panel.simpler": "Daha basit anlat",
  "panel.standard": "Normal anlatıma dön",
  "panel.simpleBadge": "Basit anlatım",
  "panel.savedSummary":
    '{date} tarihli kayıtlı özet. Yenisi için "Yeniden özetle"yi kullan.',
  "panel.openReader": "Ayrı sayfada aç",
  "panel.showFullText": "Göster",
  "panel.hideFullText": "Gizle",
  "reader.source": "Orijinal sayfa",
  "reader.expired":
    "Bu okuma sayfası artık yok (tarayıcı kapanınca silinir). FocusRead panelinden yeniden aç.",
  "panel.makeReadable": "Bu sayfayı okunur hale getir",
  "panel.tryAgain": "Tekrar dene",
  "panel.loading": "Sayfa okunuyor…",
  "panel.tldrHeading": "Özet",
  "panel.sectionsHeading": "Bölüm bölüm",
  "panel.keyPoints": "Önemli noktalar",
  "panel.readingTime": "{minutes} dk okuma",
  "panel.truncated":
    "Yapay zekâ şimdiye kadar bu sayfanın ilk %{percent} kısmını özetledi.",
  "panel.continue": "Devamını özetle",
  "panel.partHeading": "Bölüm {n} · metnin %{from}–{to} arası",

  "key.heading": "{provider} API anahtarını ekle",
  "key.description":
    "FocusRead kendi anahtarını kullanır. Ücretsiz bir anahtarı {url} adresinden alabilirsin.",
  "key.label": "API anahtarı",
  "key.replaceLabel": "Yeni API anahtarı",
  "key.saveAndTest": "Kaydet ve anahtarı test et",
  "key.testing": "Anahtarın {provider} ile test ediliyor…",
  "key.valid": "Anahtarın çalışıyor ve kaydedildi.",
  "key.invalid": "{provider} bu anahtarı kabul etmedi, bu yüzden kaydedilmedi.",
  "key.savedUnverified":
    "Anahtar kaydedildi ama şu anda kontrol edilemedi. {reason}",
  "key.saved": "{provider} için kayıtlı bir anahtar var.",
  "key.none": "Henüz kayıtlı anahtar yok.",
  "key.remove": "Anahtarı sil",
  "key.removed": "Anahtar silindi.",

  "settings.title": "{product} ayarları",
  "settings.language": "Dil",
  "settings.languageAuto": "Tarayıcıyla aynı",
  "settings.provider": "Yapay zekâ sağlayıcısı",
  "settings.providerHelp":
    "FocusRead sayfa metnini yalnızca seçtiğin sağlayıcıya ve yalnızca sen istediğinde gönderir.",
  "settings.model": "Model",
  "settings.modelDefault": "{model} (varsayılan)",
  "settings.modelCustom": "Başka bir model…",
  "settings.modelCustomLabel": "Model kimliği",
  "settings.modelCustomHelp":
    "{provider} model listesindeki herhangi bir sohbet modeli kimliği.",
  "settings.providerFree": "{provider} (ücretsiz katman)",
  "settings.loadModels": "{provider} modellerinin tümünü göster",
  "settings.modelsLoading": "{provider} modelleri yükleniyor…",
  "settings.modelsLoaded":
    "{count} model yüklendi. Yukarıdaki listeden birini seç.",
  "settings.modelChoose": "Bir model seç…",
  "settings.modelNeeded":
    "FocusRead'de {provider} için varsayılan model yok. Anahtarının kullanabildiği modelleri yükle, sonra birini seç.",
  "settings.noticeGeminiFreeTier":
    "Gemini'nin ücretsiz katmanında Google, gönderdiklerini ürünlerini geliştirmek için kullanabilir. Okuduğun sayfalar özelse ücretli bir anahtar kullan.",
  "settings.noticeOpenRouter":
    "OpenRouter metnini seçtiğin modeli barındıran şirkete iletir. Ücretsiz modellerin sağlayıcıları bu metni saklayabilir veya kullanabilir.",
  "settings.reading": "Okuma",
  "settings.font": "Yazı tipi",
  "settings.fontSans": "Tırnaksız (sans-serif)",
  "settings.fontSerif": "Tırnaklı (serif)",
  "settings.fontMono": "Eş aralıklı (monospace)",
  "settings.fontSize": "Yazı boyutu",
  "settings.lineHeight": "Satır aralığı",
  "settings.letterSpacing": "Harf aralığı",
  "settings.lineWidth": "Satır genişliği",
  "settings.chunking": "Uzun paragrafları kısa parçalara böl",
  "settings.focusEmphasis": "Odak vurgusu: her kelimenin başını kalın yaz",
  "settings.readingReset": "Okuma ayarlarını sıfırla",
  "settings.preview": "Önizleme",
  "settings.previewText":
    "## Kısa parçalara başlamak daha kolaydır\n\nUzun bir metin duvarı bir dağ gibi görünebilir. Aynı kelimeler küçük parçalar halinde geldiğinde başlamak, yerini korumak ve dikkatin dağıldıktan sonra geri dönmek daha kolaydır. Her parça yalnızca bir ya da iki fikir taşır. Okumak sakin hissettirene kadar yazı tipini, boyutu ve aralıkları değiştirebilirsin.\n\n- Bir seferde bir fikir\n\n- Net başlıklar\n\n- Nefes alacak alan",
  "settings.savedSummaries": "Kayıtlı özetler",
  "settings.saveSummaries": "Özetleri bu cihazda kaydet",
  "settings.saveSummariesHelp":
    "Bir sayfaya tekrar geldiğinde özeti yapay zekâya yeniden sormadan anında görürsün. Özetler yalnızca bu tarayıcıda, en fazla 50 tane ve 30 gün saklanır.",
  "settings.savedCount": "{count} özet kayıtlı.",
  "settings.clearSaved": "Kayıtlı özetleri sil",
  "settings.sites": "Her zaman okunur siteler",
  "settings.sitesHelp":
    "FocusRead paneli açıkken, bu sitelerdeki sayfalar açtığın anda özetlenir.",
  "settings.sitesEmpty":
    'Henüz site yok. Bir sayfayı okunur hale getirdikten sonra paneldeki "her zaman okunur yap" seçeneğini aç.',
  "settings.siteRemove": "{site} sitesini kaldır",
  "settings.remove": "Kaldır",
  "settings.shortcuts": "Klavye kısayolları",
  "settings.shortcutOpenPanel": "FocusRead'i aç",
  "settings.shortcutNone": "Atanmadı",
  "settings.shortcutsChange": "Kısayolları Chrome'da değiştir",
  "settings.contextKnown": "Bağlam penceresi: {tokens} token.",
  "settings.contextUnknown":
    "Bağlam penceresi bildirilmedi; FocusRead güvenli olması için {tokens} token kabul ediyor.",
  "settings.inputLength": "Uzun makaleler",
  "settings.inputLengthShort":
    "Kısa: yaklaşık {words} kelimeye kadar (en hızlı)",
  "settings.inputLengthMedium": "Orta: yaklaşık {words} kelimeye kadar",
  "settings.inputLengthLong": "Uzun: yaklaşık {words} kelimeye kadar",
  "settings.inputLengthMax":
    "Çok uzun: yaklaşık {words} kelimeye kadar (en yavaş)",
  "settings.inputLengthHelp":
    "Uzun bir makalenin ne kadarının yapay zekâya gönderileceği. Daha fazla metin daha yavaş yanıt ve ücretli anahtarlarda daha yüksek maliyet demektir. Ücretsiz katmanlar çok uzun metinde zaman aşımına uğrayabilir.",
  "settings.inputLimitedByModel":
    "Bu model yalnızca yaklaşık {words} kelime alabiliyor; daha uzun makaleler orada kesilir.",
  "settings.save": "Kaydet",
  "settings.saved": "Kaydedildi.",
  "key.storageNote":
    "Anahtarın yalnızca bu cihazdaki bu tarayıcıda saklanır ve yalnızca {provider} servisine gönderilir. Şifrelenmez.",
  "key.permissionDenied":
    "Anahtarını kullanmak için FocusRead'in {provider} ile bağlantı kurma iznine ihtiyacı var.",

  "ask.heading": "Bu sayfaya sor",
  "ask.label": "Merak ettiğin soru",
  "ask.placeholder": "Örneğin: önce ne yapmalıyım?",
  "ask.submit": "Sor",
  "ask.stop": "Durdur",
  "ask.thinking": "Yanıt aranıyor…",
  "ask.notFound": "Bu sayfa buna yanıt vermiyor gibi görünüyor.",
  "ask.source": "Kaynak {n}",
  "ask.privacy":
    "Sorduğun soru ve bu sayfanın eşleşen bölümleri {provider} servisine gönderilir.",
  "ask.stopped": "Durduruldu.",

  "error.no_key": "Başlamak için bir API anahtarı ekle.",
  "error.no_model": "Başlamak için ayarlardan bir {provider} modeli seç.",
  "error.extension_page":
    "Bu zaten bir FocusRead sayfası (ya da başka bir eklentinin sayfası). FocusRead okuma sayfasında özetlemeye o sayfanın kendi düğmeleriyle devam et.",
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
  "error.refused":
    "Yapay zekâ bu sayfayı özetlemeyi reddetti. Başka bir sayfa ya da model dene.",
  "error.timeout":
    "{provider} yanıt vermekte çok gecikti. Yoğun olabilir; biraz sonra tekrar dene.",
  "error.network":
    "{provider} servisine ulaşılamadı. Bağlantını kontrol et, sonra tekrar dene.",
  "error.connection_lost": "FocusRead içindeki bağlantı kesildi. Tekrar dene.",
  "error.unknown": "Bir şeyler ters gitti. Tekrar dene.",
};
