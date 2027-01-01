import type { UIStrings } from "../types";

export default {
  nav: {
    home: "Ana Sayfa",
    posts: "Yazılar",
    tags: "Etiketler",
    about: "Hakkımda",
    archives: "Arşiv",
    search: "Arama",
  },
  post: {
    publishedAt: "Yayınlanma tarihi",
    updatedAt: "Güncellendi",
    sharePostIntro: "Bu yazıyı paylaş:",
    sharePostOn: "Bu yazıyı {{platform}} üzerinden paylaş",
    sharePostViaEmail: "Bu yazıyı e-postayla paylaş",
    tagLabel: "Etiketler",
    backToTop: "Başa dön",
    tableOfContents: "İçindekiler",
    goBack: "Geri dön",
    editPage: "Sayfayı düzenle",
    previousPost: "Önceki yazı",
    nextPost: "Sonraki yazı",
  },
  pagination: {
    prev: "Önceki",
    next: "Sonraki",
    page: "Sayfa",
  },
  home: {
    socialLinks: "Sosyal bağlantılar",
    featured: "Öne çıkanlar",
    recentPosts: "Son yazılar",
    allPosts: "Tüm yazılar",
  },
  footer: {
    copyright: "Telif hakkı",
    allRightsReserved: "Tüm hakları saklıdır.",
  },
  pages: {
    tagTitle: "Etiket",
    tagDesc: "Bu etikete sahip tüm yazılar",

    tagsTitle: "Etiketler",
    tagsDesc: "Yazılarda kullanılan tüm etiketler.",

    postsTitle: "Yazılar",
    postsDesc: "Yayınladığım tüm yazılar.",

    archivesTitle: "Arşiv",
    archivesDesc: "Arşivlediğim tüm yazılar.",

    searchTitle: "Arama",
    searchDesc: "İstediğin yazıyı ara...",
  },
  a11y: {
    skipToContent: "İçeriğe geç",
    skipTableOfContents: "İçindekiler bölümüne geç",
    openMenu: "Menüyü aç",
    closeMenu: "Menüyü kapat",
    toggleTheme: "Temayı değiştir",
    searchPlaceholder: "Yazılarda ara...",
    noResults: "Sonuç bulunamadı",
    goToPreviousPage: "Önceki sayfaya git",
    goToNextPage: "Sonraki sayfaya git",
  },
  notFound: {
    title: "404 - Sayfa bulunamadı",
    message: "Sayfa bulunamadı",
    goHome: "Ana sayfaya dön",
  },
} satisfies UIStrings;
