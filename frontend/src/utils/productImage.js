const GENERIC_SEED_DOMAINS = ["images.unsplash.com"];

const PRODUCT_RULES = [
  { match: ["arduino", "kit"], img: "/images/products/arduino-kit.webp" },
  { match: ["arduino"], img: "/images/products/arduino-uno.webp" },
  { match: ["esp32"], img: "/images/products/esp32.webp" },
  { match: ["raspberry", "pi"], img: "/images/products/raspberry-pi.webp" },
  { match: ["casio"], img: "/images/products/calculator.webp" },
  { match: ["calculator"], img: "/images/products/calculator.webp" },
  { match: ["algorithms"], img: "/images/products/dsa-book.webp" },
  { match: ["data structures"], img: "/images/products/dsa-book.webp" },
  { match: ["java"], img: "/images/products/java-book.webp" },
  { match: ["python"], img: "/images/products/python-book.webp" },
  { match: ["mathematics"], img: "/images/products/math-book.webp" },
  { match: ["cloud computing"], img: "/images/products/notes-pack.webp" },
  { match: ["computer networks"], img: "/images/products/notes-pack.webp" },
  { match: ["notes"], img: "/images/products/notes-pack.webp" },
  { match: ["lamp"], img: "/images/products/study-lamp.webp" },
  { match: ["kettle"], img: "/images/products/electric-kettle.webp" },
  { match: ["extension"], img: "/images/products/extension-board.webp" },
  { match: ["fan"], img: "/images/products/table-fan.webp" },
  { match: ["laptop table"], img: "/images/products/laptop-table.webp" },
  { match: ["hostel starter"], img: "/images/products/hostel-kit.webp" },
  { match: ["multimeter"], img: "/images/products/multimeter.webp" },
  { match: ["breadboard"], img: "/images/products/breadboard-kit.webp" },
  { match: ["drawing"], img: "/images/products/drawing-kit.webp" },
  { match: ["drafter"], img: "/images/products/drawing-kit.webp" },
  { match: ["lab coat"], img: "/images/products/lab-coat.webp" },
  { match: ["apron"], img: "/images/products/lab-coat.webp" },
  { match: ["soldering"], img: "/images/products/soldering-kit.webp" },
  { match: ["badminton"], img: "/images/products/badminton.webp" },
  { match: ["cricket"], img: "/images/products/cricket-bat.webp" },
  { match: ["football"], img: "/images/products/football.webp" },
  { match: ["bicycle"], img: "/images/products/bicycle.webp" },
  { match: ["cycle"], img: "/images/products/bicycle.webp" },
];

const CATEGORY_FALLBACKS = {
  Electronics: "/images/products/cat-electronics.webp",
  "Books & Notes": "/images/products/cat-books.webp",
  "Hostel Essentials": "/images/products/cat-hostel.webp",
  "Lab & Engineering": "/images/products/cat-lab.webp",
  "Sports & Fitness": "/images/products/cat-sports.webp",
  "Cycles & Mobility": "/images/products/cat-cycles.webp",
  Academic: "/images/products/cat-academic.webp",
  Other: "/images/products/cat-academic.webp",
};

function isCustomSellerPhoto(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://") && !trimmed.startsWith("/images/")) {
    return false;
  }
  return !GENERIC_SEED_DOMAINS.some((domain) => trimmed.includes(domain));
}

export function resolveProductImage(listing) {
  const title = (listing?.title || "").toLowerCase();
  const desc = (listing?.description || "").toLowerCase();
  const fallbackSrc = CATEGORY_FALLBACKS[listing?.category] || "/images/products/cat-academic.webp";

  // 1. Seller-uploaded photograph (non-placeholder URL)
  if (isCustomSellerPhoto(listing?.imageUrl)) {
    return {
      src: listing.imageUrl.trim(),
      fallbackSrc,
      isRepresentative: false,
    };
  }

  // 2 & 3. Explicit product-specific or keyword-based representative WebP
  const haystack = `${title} ${desc}`;
  for (const rule of PRODUCT_RULES) {
    if (rule.match.every((kw) => haystack.includes(kw))) {
      return {
        src: rule.img,
        fallbackSrc,
        isRepresentative: true,
      };
    }
  }

  // 4. Category-specific fallback
  return {
    src: fallbackSrc,
    fallbackSrc,
    isRepresentative: true,
  };
}
