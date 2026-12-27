// The demo marketplace: sample sellers, their listings and review texts.

export const SELLERS = [
  {
    name: "Dwayne Campbell",
    email: "dwayne@skillyard.demo",
    headline: "Brand designer, 8 years",
    location: "New Kingston",
    color: "#0F766E",
  },
  {
    name: "Kerry-Ann Wright",
    email: "kerryann@skillyard.demo",
    headline: "Wedding and portrait photographer",
    location: "Montego Bay",
    color: "#B45309",
  },
  {
    name: "Marlon Thompson",
    email: "marlon@skillyard.demo",
    headline: "Licensed plumber and handyman",
    location: "Portmore",
    color: "#1D4ED8",
  },
  {
    name: "Shanice Brown",
    email: "shanice@skillyard.demo",
    headline: "CSEC and CAPE maths tutor",
    location: "Mandeville",
    color: "#7C3AED",
  },
  {
    name: "Tash Reid",
    email: "tash@skillyard.demo",
    headline: "Mobile braider and natural hair stylist",
    location: "Spanish Town",
    color: "#DB2777",
  },
  {
    name: "Andre Clarke",
    email: "andre@skillyard.demo",
    headline: "Web developer, Shopify and WordPress",
    location: "Kingston",
    color: "#0369A1",
  },
  {
    name: "Nadine Ellis",
    email: "nadine@skillyard.demo",
    headline: "Caterer, Jamaican and fusion menus",
    location: "Ocho Rios",
    color: "#C2410C",
  },
  {
    name: "Ricardo Gayle",
    email: "ricardo@skillyard.demo",
    headline: "Copywriter and social media manager",
    location: "May Pen",
    color: "#15803D",
  },
];

const pk = (
  basic: [number, number, string[]],
  standard: [number, number, string[]],
  premium: [number, number, string[]],
) => ({
  basic: { price: basic[0], days: basic[1], features: basic[2] },
  standard: { price: standard[0], days: standard[1], features: standard[2] },
  premium: { price: premium[0], days: premium[1], features: premium[2] },
});

export const LISTINGS: {
  seller: number;
  title: string;
  category: string;
  description: string;
  packages: ReturnType<typeof pk>;
}[] = [
  {
    seller: 0,
    category: "design",
    title: "I will design a modern logo and brand kit for your business",
    description:
      "A clean, memorable logo with colours and fonts that work on signs, shirts and social media. You get sketches first, then two rounds of changes.",
    packages: pk(
      [12000, 3, ["1 logo concept", "PNG and JPG files", "1 revision"]],
      [25000, 5, ["3 logo concepts", "Colour palette and fonts", "Vector files", "2 revisions"]],
      [45000, 7, ["5 concepts", "Full brand guide", "Social media kit", "Business card design", "Unlimited revisions"]],
    ),
  },
  {
    seller: 0,
    category: "design",
    title: "I will design eye-catching flyers and social posts for your event",
    description:
      "Party, church, school or business event, I make designs that stop people scrolling. Sized for Instagram, WhatsApp status and print.",
    packages: pk(
      [4500, 1, ["1 flyer design", "Instagram size"]],
      [9000, 2, ["Flyer and 3 social posts", "Print-ready PDF"]],
      [16000, 3, ["Full event pack", "Story and reel covers", "Print and digital files"]],
    ),
  },
  {
    seller: 1,
    category: "photography",
    title: "I will shoot your wedding, birthday or family portraits",
    description:
      "Relaxed, natural photos with light editing. Island-wide travel. Gallery delivered online so family abroad can download.",
    packages: pk(
      [30000, 5, ["1 hour shoot", "40 edited photos"]],
      [65000, 7, ["3 hours", "150 edited photos", "Online gallery"]],
      [150000, 14, ["Full day", "400+ photos", "Second shooter", "Printed album"]],
    ),
  },
  {
    seller: 1,
    category: "photography",
    title: "I will take product photos for your online shop",
    description:
      "Clean white-background and lifestyle photos that make products sell. Great for Instagram shops and websites.",
    packages: pk(
      [8000, 2, ["5 products", "White background"]],
      [18000, 3, ["15 products", "White and lifestyle"]],
      [35000, 5, ["40 products", "Lifestyle set", "Short video clips"]],
    ),
  },
  {
    seller: 2,
    category: "home",
    title: "I will fix leaks, install fixtures and handle home plumbing",
    description:
      "Leaking pipes, blocked drains, water heater installs and bathroom fixtures. Licensed, insured and on time. Parts quoted before work starts.",
    packages: pk(
      [6000, 1, ["Call-out and diagnosis", "Up to 1 hour labour"]],
      [12000, 1, ["Up to 3 hours labour", "Minor parts included"]],
      [28000, 2, ["Full bathroom fixture install", "Water heater install", "1-month guarantee"]],
    ),
  },
  {
    seller: 3,
    category: "tutoring",
    title: "I will tutor CSEC and CAPE maths online or in person",
    description:
      "Patient, exam-focused tutoring with past papers and clear notes. Students improve their grades in a term.",
    packages: pk(
      [3000, 1, ["1 one-hour session", "Past paper practice"]],
      [11000, 7, ["4 sessions", "Topic notes", "Progress report"]],
      [26000, 30, ["10 sessions", "Mock exam and marking", "WhatsApp homework help"]],
    ),
  },
  {
    seller: 4,
    category: "beauty",
    title: "I will do knotless braids and natural styles at your home",
    description:
      "Neat, long-lasting braids and twists in the comfort of your home. Hair can be included. Kids' styles too.",
    packages: pk(
      [8000, 1, ["Cornrows or simple style", "Your hair"]],
      [15000, 1, ["Medium knotless braids", "Hair included"]],
      [24000, 1, ["Small knotless or boho braids", "Hair included", "Beads and cuffs"]],
    ),
  },
  {
    seller: 5,
    category: "tech",
    title: "I will build a fast, mobile-friendly website for your business",
    description:
      "WordPress or Shopify sites that load fast and look great on phones, with WhatsApp chat and Google Maps built in.",
    packages: pk(
      [40000, 7, ["One-page site", "Contact form", "Mobile friendly"]],
      [90000, 14, ["5 pages", "Blog or shop setup", "Basic SEO"]],
      [180000, 21, ["Online store up to 50 products", "Payments setup", "Training session"]],
    ),
  },
  {
    seller: 5,
    category: "tech",
    title: "I will set up your laptop, Wi-Fi and printer the right way",
    description:
      "Slow laptop, patchy Wi-Fi or a printer that won't connect, I sort it out and show you how to keep it running.",
    packages: pk(
      [5000, 1, ["Remote help, 1 hour"]],
      [10000, 1, ["Home or office visit", "Up to 2 devices"]],
      [20000, 2, ["Small office setup", "Backups and security"]],
    ),
  },
  {
    seller: 6,
    category: "events",
    title: "I will cater your party with Jamaican and fusion dishes",
    description:
      "Jerk chicken, curry goat, rice and peas, festival, fresh salads and desserts. Set-up and serving staff available.",
    packages: pk(
      [45000, 3, ["Up to 20 guests", "2 mains, 2 sides"]],
      [95000, 5, ["Up to 50 guests", "3 mains, 3 sides, dessert"]],
      [210000, 7, ["Up to 120 guests", "Full buffet", "Serving staff", "Set-up and clean-up"]],
    ),
  },
  {
    seller: 7,
    category: "writing",
    title: "I will write captions and run your Instagram for a month",
    description:
      "Scroll-stopping captions, a posting plan and replies to comments, written in a voice that sounds like your brand.",
    packages: pk(
      [7000, 2, ["10 captions", "Hashtag set"]],
      [22000, 30, ["Content calendar", "20 posts written", "Weekly report"]],
      [45000, 30, ["Full account management", "Reels scripts", "Comment replies"]],
    ),
  },
  {
    seller: 7,
    category: "writing",
    title: "I will write your CV and cover letter so you get interviews",
    description: "A clear, modern CV that shows your strengths, plus a cover letter you can tailor in minutes.",
    packages: pk(
      [5000, 2, ["CV rewrite"]],
      [8500, 3, ["CV and cover letter"]],
      [14000, 4, ["CV, cover letter and LinkedIn profile"]],
    ),
  },
];

export const REVIEWS = [
  "Fast, friendly and exactly what I asked for. Highly recommend.",
  "Great communication from start to finish. Will book again.",
  "Really professional. The result was even better than I imagined.",
  "On time and easy to work with. Thank you!",
  "Good work, needed one small change and they did it quickly.",
];
