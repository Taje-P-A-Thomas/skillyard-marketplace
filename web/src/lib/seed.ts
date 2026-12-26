import { hashPassword } from "./password";

type Runner = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'buyer',
    headline TEXT DEFAULT '',
    location TEXT DEFAULT 'Kingston',
    color TEXT DEFAULT '#0F766E',
    wallet INT NOT NULL DEFAULT 0,
    suspended BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS listings (
    id SERIAL PRIMARY KEY,
    seller_id INT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    packages JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    listing_id INT NOT NULL REFERENCES listings(id),
    buyer_id INT NOT NULL REFERENCES users(id),
    seller_id INT NOT NULL REFERENCES users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (listing_id, buyer_id)
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INT NOT NULL REFERENCES conversations(id),
    sender_id INT NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'text',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    listing_id INT NOT NULL REFERENCES listings(id),
    buyer_id INT NOT NULL REFERENCES users(id),
    seller_id INT NOT NULL REFERENCES users(id),
    conversation_id INT REFERENCES conversations(id),
    package TEXT NOT NULL,
    price INT NOT NULL,
    buyer_fee INT NOT NULL,
    commission INT NOT NULL,
    days INT NOT NULL,
    requirements TEXT DEFAULT '',
    delivery_note TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'awaiting_payment',
    dispute_reason TEXT DEFAULT '',
    resolution TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    paid_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    order_id INT UNIQUE NOT NULL REFERENCES orders(id),
    listing_id INT NOT NULL REFERENCES listings(id),
    buyer_id INT NOT NULL REFERENCES users(id),
    rating INT NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS ledger (
    id SERIAL PRIMARY KEY,
    order_id INT REFERENCES orders(id),
    user_id INT REFERENCES users(id),
    kind TEXT NOT NULL,
    amount INT NOT NULL,
    note TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
];

const SELLERS = [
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

const LISTINGS: {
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

const REVIEWS = [
  "Fast, friendly and exactly what I asked for. Highly recommend.",
  "Great communication from start to finish. Will book again.",
  "Really professional. The result was even better than I imagined.",
  "On time and easy to work with. Thank you!",
  "Good work, needed one small change and they did it quickly.",
];

const HOUR = 3600000;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

/** Multi-row insert with explicit ids, so the whole seed runs in a handful of queries (fast on a cold start). */
async function insertMany(run: Runner, table: string, cols: string[], rows: unknown[][]) {
  if (!rows.length) return;
  const params: unknown[] = [];
  const values = rows
    .map(
      (r) =>
        "(" +
        r
          .map((v) => {
            params.push(v);
            return "$" + params.length;
          })
          .join(",") +
        ")",
    )
    .join(",");
  await run(`INSERT INTO ${table} (${cols.join(",")}) VALUES ${values}`, params);
}

export async function seed(run: Runner) {
  // Only one cold start gets to seed, even if two start at the same moment.
  const claimed = await run(
    "INSERT INTO meta (key, value) VALUES ('seeded', now()::text) ON CONFLICT DO NOTHING RETURNING key",
  );
  if (!claimed.length) return;

  const pw = hashPassword("demo1234");
  const users: unknown[][] = [];
  let uid = 0;
  const addUser = (u: {
    name: string;
    email: string;
    role: string;
    headline?: string;
    location?: string;
    color?: string;
    wallet?: number;
  }) => {
    uid++;
    users.push([
      uid,
      u.name,
      u.email,
      pw,
      u.role,
      u.headline || "",
      u.location || "Kingston",
      u.color || "#0F766E",
      u.wallet || 0,
      ago((30 + ((uid * 37) % 380)) * DAY),
    ]);
    return uid;
  };

  const sellerIds = SELLERS.map((s, i) => addUser({ ...s, role: "seller", wallet: 18000 + ((i * 7919) % 60000) }));
  const maya = addUser({
    name: "Maya Johnson",
    email: "maya@skillyard.demo",
    role: "buyer",
    location: "Kingston",
    color: "#9333EA",
  });
  const jordan = addUser({
    name: "Jordan Lewis",
    email: "jordan@skillyard.demo",
    role: "buyer",
    location: "Montego Bay",
    color: "#0891B2",
  });
  const buyers = [maya, jordan];
  for (const [name, color] of [
    ["Chris Morgan", "#EA580C"],
    ["Alicia Grant", "#16A34A"],
    ["Omar Bailey", "#4F46E5"],
    ["Simone Hall", "#BE185D"],
  ]) {
    buyers.push(addUser({ name, email: name.split(" ")[0].toLowerCase() + "@buyers.demo", role: "buyer", color }));
  }
  addUser({
    name: "Skillyard Admin",
    email: "admin@skillyard.demo",
    role: "admin",
    headline: "Trust and safety",
    color: "#111827",
  });

  const listings = LISTINGS.map((l, i) => [
    i + 1,
    sellerIds[l.seller],
    l.title,
    l.category,
    l.description,
    JSON.stringify(l.packages),
    ago((20 + i * 11) * DAY),
  ]);
  const listingId = (i: number) => i + 1;

  const orders: unknown[][] = [];
  const reviews: unknown[][] = [];
  const ledger: unknown[][] = [];
  const convs: unknown[][] = [];
  const msgs: unknown[][] = [];
  let oid = 0;
  let k = 0;

  // Past, completed orders with reviews give every listing a track record.
  LISTINGS.forEach((l, i) => {
    const count = 2 + (i % 3);
    for (let j = 0; j < count; j++) {
      const pkgName = (["basic", "standard", "premium"] as const)[(i + j) % 3];
      const pkg = l.packages[pkgName];
      const buyer = buyers[(i + j) % buyers.length];
      const d = 10 + ((i * 7 + j * 13) % 120);
      oid++;
      orders.push([
        oid,
        listingId(i),
        buyer,
        sellerIds[l.seller],
        null,
        pkgName,
        pkg.price,
        Math.round(pkg.price * 0.05),
        Math.round(pkg.price * 0.1),
        pkg.days,
        "See chat for details",
        "All done, files attached.",
        "completed",
        "",
        ago(d * DAY),
        ago(d * DAY),
        ago((d - 2) * DAY),
        ago((d - 3) * DAY),
      ]);
      reviews.push([
        listingId(i) * 100 + j,
        oid,
        listingId(i),
        buyer,
        (k + j) % 6 === 4 ? 4 : 5,
        REVIEWS[k % REVIEWS.length],
        ago((d - 4) * DAY),
      ]);
      ledger.push([oid, buyer, "hold", Math.round(pkg.price * 1.05), "Buyer paid into escrow", ago(d * DAY)]);
      ledger.push([
        oid,
        sellerIds[l.seller],
        "release",
        Math.round(pkg.price * 0.9),
        "Released to seller",
        ago((d - 3) * DAY),
      ]);
      ledger.push([oid, null, "fee", Math.round(pkg.price * 0.15), "Platform fees", ago((d - 3) * DAY)]);
      k++;
    }
  });

  // Live orders for the demo accounts: one delivered waiting on Maya, one in progress, one disputed for the admin.
  let cid = 0;
  const live = (
    listing: number,
    buyer: number,
    pkgName: "basic" | "standard" | "premium",
    status: string,
    hours: number,
    req: string,
    note = "",
    reason = "",
  ) => {
    const l = LISTINGS[listing];
    const pkg = l.packages[pkgName];
    cid++;
    oid++;
    convs.push([cid, listingId(listing), buyer, sellerIds[l.seller], ago(3 * HOUR)]);
    orders.push([
      oid,
      listingId(listing),
      buyer,
      sellerIds[l.seller],
      cid,
      pkgName,
      pkg.price,
      Math.round(pkg.price * 0.05),
      Math.round(pkg.price * 0.1),
      pkg.days,
      req,
      note,
      status,
      reason,
      ago(hours * HOUR),
      ago(hours * HOUR),
      status === "delivered" || status === "disputed" ? ago(3 * HOUR) : null,
      null,
    ]);
    ledger.push([oid, buyer, "hold", Math.round(pkg.price * 1.05), "Buyer paid into escrow", ago(hours * HOUR)]);
    return cid;
  };
  const say = (conv: number, who: number, body: string, hours: number) =>
    msgs.push([conv, who, body, ago(hours * HOUR)]);

  const a = live(
    0,
    maya,
    "standard",
    "delivered",
    70,
    "Business name is Blue Lagoon Smoothies. I like teal and coral, fun but clean.",
    "Here are your 3 logo concepts, the colour palette and all files. Let me know which one you love!",
  );
  say(a, maya, "Hi Dwayne! Can you do a smoothie bar logo, teal and coral?", 72);
  say(a, sellerIds[0], "Definitely! Sounds fun. What's the business called?", 71);
  say(a, maya, "Blue Lagoon Smoothies. I just placed the order for the Standard package.", 70);
  say(a, sellerIds[0], "Got it, starting today. You'll see sketches tomorrow.", 69);
  say(a, sellerIds[0], "Delivered! Three concepts are in the order. Tell me which one you like best.", 3);

  const b = live(
    5,
    maya,
    "standard",
    "in_progress",
    30,
    "My son is in fifth form and struggling with algebra and graphs. Weekday evenings work best.",
  );
  say(b, sellerIds[3], "Hi Maya, first session Tuesday at 6 PM on Zoom?", 28);
  say(b, maya, "Perfect, thank you!", 27);

  const c = live(
    7,
    jordan,
    "basic",
    "disputed",
    200,
    "One-page site for my car rental business, with a contact form.",
    "Site is live, link sent in chat.",
    "The contact form doesn't send emails and the site isn't mobile friendly as promised.",
  );
  say(c, jordan, "The form is broken and it looks off on my phone.", 20);
  say(c, sellerIds[5], "The form works on my side, maybe check spam?", 19);

  // An open inquiry with no order yet, for Dwayne's inbox.
  cid++;
  convs.push([cid, listingId(1), jordan, sellerIds[0], ago(2 * HOUR)]);
  say(cid, jordan, "Hey! Do you do church anniversary flyers? Need it by Friday.", 2);

  await insertMany(
    run,
    "users",
    ["id", "name", "email", "password_hash", "role", "headline", "location", "color", "wallet", "created_at"],
    users,
  );
  await insertMany(
    run,
    "listings",
    ["id", "seller_id", "title", "category", "description", "packages", "created_at"],
    listings,
  );
  await insertMany(run, "conversations", ["id", "listing_id", "buyer_id", "seller_id", "updated_at"], convs);
  await insertMany(
    run,
    "orders",
    [
      "id",
      "listing_id",
      "buyer_id",
      "seller_id",
      "conversation_id",
      "package",
      "price",
      "buyer_fee",
      "commission",
      "days",
      "requirements",
      "delivery_note",
      "status",
      "dispute_reason",
      "created_at",
      "paid_at",
      "delivered_at",
      "closed_at",
    ],
    orders,
  );
  await insertMany(
    run,
    "reviews",
    ["id", "order_id", "listing_id", "buyer_id", "rating", "body", "created_at"],
    reviews,
  );
  await insertMany(run, "ledger", ["order_id", "user_id", "kind", "amount", "note", "created_at"], ledger);
  await insertMany(run, "messages", ["conversation_id", "sender_id", "body", "created_at"], msgs);
  for (const t of ["users", "listings", "conversations", "orders", "reviews"]) {
    await run(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT MAX(id) FROM ${t}))`);
  }
}
