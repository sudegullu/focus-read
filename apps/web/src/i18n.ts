export const SITE_LOCALES = ["en", "tr"] as const;
export type SiteLocale = (typeof SITE_LOCALES)[number];

export interface Feature {
  title: string;
  body: string;
}

export interface Step {
  title: string;
  body: string;
}

export interface SiteCopy {
  meta: { title: string; description: string };
  skipLink: string;
  nav: {
    label: string;
    features: string;
    how: string;
    privacy: string;
    language: string;
  };
  otherLocaleName: string;
  hero: {
    title: string;
    lead: string;
    storeBadge: string;
    howLink: string;
  };
  demo: {
    caption: string;
    label: string;
    title: string;
    readingTime: string;
    tldrHeading: string;
    tldr: string[];
    todoHeading: string;
    todos: string[];
    askHeading: string;
    question: string;
    answer: string;
    source: string;
  };
  features: { heading: string; intro: string; items: Feature[] };
  how: {
    heading: string;
    steps: Step[];
    providersNote: string;
  };
  privacy: { heading: string; points: string[]; honest: string };
  footer: { independent: string; trademark: string };
}

const en: SiteCopy = {
  meta: {
    title: "FocusRead: calmer reading for ADHD brains",
    description:
      "A browser extension that turns long web pages into a calm reading view: a short TL;DR, sections you can scan, things to do, and answers to your questions about the page.",
  },
  skipLink: "Skip to content",
  nav: {
    label: "Main",
    features: "Features",
    how: "How it works",
    privacy: "Privacy",
    language: "Language",
  },
  otherLocaleName: "Türkçe",
  hero: {
    title: "Read the web without losing the thread.",
    lead: "FocusRead turns long articles into a calm reading view: a short TL;DR, sections you can scan, the things you need to do, and answers to your questions about the page. Made for ADHD brains, useful for everyone.",
    storeBadge: "Coming soon to the Chrome Web Store",
    howLink: "See how it works",
  },
  demo: {
    caption: "The FocusRead side panel next to an article.",
    label:
      "Example FocusRead side panel: a TL;DR, a to-do list and an answered question with its source.",
    title: "How to renew your passport",
    readingTime: "9 min read",
    tldrHeading: "TL;DR",
    tldr: [
      "Renew online if your old passport is undamaged.",
      "It takes about three weeks, so apply early.",
    ],
    todoHeading: "Things to do",
    todos: ["Take a new photo", "Find your old passport number"],
    askHeading: "Ask this page",
    question: "Can I still travel while I wait?",
    answer: "No, you send your old passport in with the application.",
    source: "Source 4",
  },
  features: {
    heading: "Less to hold in your head",
    intro:
      "Open the panel on any article. The reading tools work right away, and the AI parts appear as they are written.",
    items: [
      {
        title: "TL;DR first",
        body: "One to three lines with the point of the page, before anything else.",
      },
      {
        title: "Section by section",
        body: "Each part of the article as a short heading, a one-line summary and a few key points.",
      },
      {
        title: "Things to do",
        body: "Steps, tasks and deadlines pulled out into a checklist you can tick off.",
      },
      {
        title: "Ask this page",
        body: "Ask a question and get a short answer from the page itself, with the passage it came from.",
      },
      {
        title: "Explain more simply",
        body: "One click for a shorter version in everyday words. Key terms come with plain explanations.",
      },
      {
        title: "Focus aids",
        body: "A reading ruler, a focus mode that dims everything but the current paragraph, bold word beginnings, and your own font, size and spacing.",
      },
    ],
  },
  how: {
    heading: "How it works",
    steps: [
      {
        title: "Add FocusRead to Chrome",
        body: "It runs in the side panel, next to the page you are reading.",
      },
      {
        title: "Bring your own AI key",
        body: "Paste a key from the AI provider you like. Several have free tiers.",
      },
      {
        title: "Open an article and click FocusRead",
        body: "The reading view appears at once; the summary streams in a few seconds later.",
      },
    ],
    providersNote:
      "Works with NVIDIA NIM, Groq, Google Gemini, OpenRouter, Anthropic Claude and OpenAI. The reading tools need no key at all.",
  },
  privacy: {
    heading: "Your reading stays yours",
    points: [
      "No account and no FocusRead server. There is nothing for us to collect.",
      "Page text goes only to the AI provider you chose, and only when you ask.",
      "Your API key stays in your browser and is sent only to that provider.",
      "Saved summaries stay on your device, and you can turn them off or delete them.",
    ],
    honest:
      "To be clear: your key is kept in the browser's extension storage, which is not an encrypted vault.",
  },
  footer: {
    independent: "FocusRead is an independent project.",
    trademark:
      "Product names belong to their owners. FocusRead is not affiliated with any AI provider.",
  },
};

const tr: SiteCopy = {
  meta: {
    title: "FocusRead: DEHB'li zihinler için daha sakin okuma",
    description:
      "Uzun web sayfalarını sakin bir okuma görünümüne çeviren tarayıcı eklentisi: kısa bir özet, göz gezdirebileceğin bölümler, yapılacaklar ve sayfa hakkındaki sorularına yanıtlar.",
  },
  skipLink: "İçeriğe geç",
  nav: {
    label: "Ana menü",
    features: "Özellikler",
    how: "Nasıl çalışır",
    privacy: "Gizlilik",
    language: "Dil",
  },
  otherLocaleName: "English",
  hero: {
    title: "İpi kaçırmadan oku.",
    lead: "FocusRead uzun yazıları sakin bir okuma görünümüne çevirir: kısa bir özet, göz gezdirebileceğin bölümler, yapman gerekenler ve sayfa hakkındaki sorularına yanıtlar. DEHB'li zihinler için yapıldı, herkesin işine yarar.",
    storeBadge: "Yakında Chrome Web Mağazası'nda",
    howLink: "Nasıl çalıştığını gör",
  },
  demo: {
    caption: "Bir yazının yanında FocusRead yan paneli.",
    label:
      "Örnek FocusRead yan paneli: kısa özet, yapılacaklar listesi ve kaynağıyla yanıtlanmış bir soru.",
    title: "Pasaport nasıl yenilenir",
    readingTime: "9 dk okuma",
    tldrHeading: "Özet",
    tldr: [
      "Eski pasaportun hasarsızsa yenilemeyi internetten yap.",
      "Yaklaşık üç hafta sürüyor, erken başvur.",
    ],
    todoHeading: "Yapılacaklar",
    todos: ["Yeni fotoğraf çektir", "Eski pasaport numaranı bul"],
    askHeading: "Bu sayfaya sor",
    question: "Beklerken seyahat edebilir miyim?",
    answer: "Hayır, eski pasaportunu başvuruyla birlikte gönderiyorsun.",
    source: "Kaynak 4",
  },
  features: {
    heading: "Aklında tutman gereken daha az şey",
    intro:
      "Paneli herhangi bir yazıda aç. Okuma araçları hemen çalışır, yapay zekâ kısımları yazıldıkça görünür.",
    items: [
      {
        title: "Önce özet",
        body: "Sayfanın ana fikri bir ila üç satırda, her şeyden önce.",
      },
      {
        title: "Bölüm bölüm",
        body: "Yazının her kısmı kısa bir başlık, tek satırlık bir özet ve birkaç önemli noktayla.",
      },
      {
        title: "Yapılacaklar",
        body: "Adımlar, görevler ve son tarihler işaretleyebileceğin bir listede.",
      },
      {
        title: "Bu sayfaya sor",
        body: "Bir soru sor, sayfanın kendisinden kısa bir yanıt al; yanıtın geldiği bölümle birlikte.",
      },
      {
        title: "Daha basit anlat",
        body: "Tek tıkla gündelik kelimelerle daha kısa bir sürüm. Zor terimler sade açıklamalarıyla gelir.",
      },
      {
        title: "Odak yardımcıları",
        body: "Okuma cetveli, yalnızca o anki paragrafı aydınlık bırakan odak modu, kalın kelime başları ve kendi yazı tipin, boyutun, aralığın.",
      },
    ],
  },
  how: {
    heading: "Nasıl çalışır",
    steps: [
      {
        title: "FocusRead'i Chrome'a ekle",
        body: "Okuduğun sayfanın yanında, yan panelde çalışır.",
      },
      {
        title: "Kendi yapay zekâ anahtarını getir",
        body: "Sevdiğin yapay zekâ sağlayıcısından bir anahtar yapıştır. Birçoğunun ücretsiz katmanı var.",
      },
      {
        title: "Bir yazı aç ve FocusRead'e tıkla",
        body: "Okuma görünümü hemen açılır; özet birkaç saniye içinde akmaya başlar.",
      },
    ],
    providersNote:
      "NVIDIA NIM, Groq, Google Gemini, OpenRouter, Anthropic Claude ve OpenAI ile çalışır. Okuma araçları için hiç anahtar gerekmez.",
  },
  privacy: {
    heading: "Okuduğun sende kalır",
    points: [
      "Hesap yok, FocusRead sunucusu yok. Toplayacağımız bir şey yok.",
      "Sayfa metni yalnızca seçtiğin yapay zekâ sağlayıcısına, yalnızca sen istediğinde gider.",
      "API anahtarın tarayıcında kalır ve yalnızca o sağlayıcıya gönderilir.",
      "Kaydedilen özetler cihazında kalır; kapatabilir ya da silebilirsin.",
    ],
    honest:
      "Açık olmak gerekirse: anahtarın tarayıcının eklenti depolamasında tutulur, bu şifreli bir kasa değildir.",
  },
  footer: {
    independent: "FocusRead bağımsız bir projedir.",
    trademark:
      "Ürün adları sahiplerine aittir. FocusRead hiçbir yapay zekâ sağlayıcısıyla bağlantılı değildir.",
  },
};

export const COPY: Record<SiteLocale, SiteCopy> = { en, tr };
