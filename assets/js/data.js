const campusCatalogue = {
  featuredProfiles: [
    {
      id: "gauri",
      name: "Gauri Gandre",
      title: "Paint & Drawing Artist",
      image: "assets/images/profiles/gauriprofilepicture.jpeg",
      price: "Phone cover art from Rs 249",
      email: "gauri.gandre@craftified.in",
      location: "Arts corner, main campus",
      responseTime: "Usually replies in 2 hours",
      priceRange: { min: 249, max: 899, defaultValue: 449, step: 50 },
      rating: "4.9",
      reviews: 36,
      works: 42,
      bio: "Gauri creates hand-painted phone covers, colorful paintings, and expressive sketches. Her work feels personal, detailed, and perfect for custom gifts or room decor.",
      hobbies: ["Painting", "Sketching", "Custom phone covers", "Portrait art"],
      gallery: [
        { title: "Hand-Painted Floral Phone Cover", src: "assets/images/real-works/gauri_work1.jpeg" },
        { title: "Krishna Inspired Painting", src: "assets/images/real-works/gauri_work2.jpeg" },
        { title: "Realistic Pencil Portrait", src: "assets/images/real-works/gauri_work3.jpeg" }
      ],
      review: "\"Her painting work looks clean, thoughtful, and genuinely handmade with care.\"",
      note: "Popular for custom painted accessories, devotional art, and detailed portrait sketches."
    },
    {
      id: "vishv",
      name: "Vishv Chavan",
      title: "Poetry & Shayari Writer",
      image: "assets/images/profiles/vishvprofilepicture.jpeg",
      price: "Custom shayari from Rs 149",
      email: "vishv.words@craftified.in",
      location: "Literature club desk",
      responseTime: "Usually replies in 4 hours",
      priceRange: { min: 149, max: 699, defaultValue: 299, step: 50 },
      rating: "4.7",
      reviews: 24,
      works: 43,
      bio: "Vishv writes personal poems and shayari for birthdays, farewells, crush notes, and special occasions. His writing style is emotional, simple, and memorable.",
      hobbies: ["Poetry", "Shayari", "Letter writing", "Open mic"],
      gallery: [
        { title: "Personalized Shayari Note", src: "assets/images/works/vishv_work1.jpeg" },
        { title: "Farewell Poem Card", src: "assets/images/works/vishv_work2.jpeg" },
        { title: "Romantic Shayari Letter", src: "assets/images/works/vishv_work3.jpeg" }
      ],
      review: "\"He wrote a farewell shayari for my friend and everyone loved it.\"",
      note: "Strong choice for personalized lines, event scripts, dedication notes, and emotional message writing."
    },
    {
      id: "aditi",
      name: "Aditi",
      title: "Knitting & Handmade Wool Crafts",
      image: "assets/images/profiles/app.jpeg",
      price: "Handmade gifts from Rs 199",
      email: "aditi.crafts@craftified.in",
      location: "Hostel craft club",
      responseTime: "Usually replies by evening",
      priceRange: { min: 199, max: 799, defaultValue: 349, step: 50 },
      rating: "4.8",
      reviews: 27,
      works: 34,
      bio: "Aditi makes adorable crochet and wool creations that feel perfect for gifting. Her small handmade pieces are cute, memorable, and very student-friendly in pricing.",
      hobbies: ["Knitting", "Crochet", "Handmade gifts", "Wool accessories"],
      gallery: [
        { title: "Crochet Penguin Charm", src: "assets/images/real-works/aditi_work1.jpeg" },
        { title: "Mini Crochet Rose Bouquet", src: "assets/images/real-works/aditi_work2.jpeg" },
        { title: "Handmade Crochet Bow", src: "assets/images/real-works/aditi_work3.jpeg" }
      ],
      review: "\"The crochet pieces looked super neat and made such a cute personalized gift.\"",
      note: "Best suited for handmade charms, crochet flowers, bows, and small custom gift pieces."
    }
  ],
  extraProfiles: [
    {
      id: "samyak",
      name: "Samyak Misal",
      title: "Video Editor & Portrait Photographer",
      image: "assets/images/profiles/samyakprofilepicture.jpeg",
      price: "Premium edits from Rs 699",
      email: "samyak.media@craftified.in",
      location: "Media lab, second floor",
      responseTime: "Usually replies in 1 hour",
      priceRange: { min: 699, max: 2499, defaultValue: 1199, step: 100 },
      rating: "5.0",
      reviews: 41,
      works: 72,
      bio: "Samyak edits polished personalized videos with sharp transitions, music sync, and clean storytelling. He also clicks standout portrait photos for profiles, events, and memories.",
      hobbies: ["Video editing", "Photography", "Portrait shoots", "Reels"],
      gallery: [
        { title: "Street Moment Video Frame", src: "assets/images/real-works/samyak_work_1.jpeg" },
        { title: "Personal Edit Still", src: "assets/images/real-works/samyak_work_2.jpeg" },
        { title: "Cinematic Portrait Capture", src: "assets/images/real-works/samyak_work3.jpeg" }
      ],
      review: "\"The birthday edit looked professional and he delivered faster than expected.\"",
      note: "Ideal for birthday edits, college event recap videos, cinematic portraits, and social media packages."
    },
    {
      id: "pratiksha",
      name: "Pratiksha",
      title: "Resin Artist & Keychain Maker",
      image: "assets/images/profiles/ppp.jpeg",
      price: "Custom resin art from Rs 199",
      email: "pratiksha.resin@craftified.in",
      location: "Design studio table",
      responseTime: "Usually replies in 3 hours",
      priceRange: { min: 199, max: 999, defaultValue: 399, step: 50 },
      rating: "4.9",
      reviews: 31,
      works: 39,
      bio: "Pratiksha creates customized resin keychains with preserved flowers, shimmer details, and alphabet designs. Her products feel premium, aesthetic, and perfect for gifting.",
      hobbies: ["Resin art", "Keychains", "Pressed flowers", "Custom initials"],
      gallery: [
        { title: "Golden Resin Initial Keychain", src: "assets/images/real-works/pratiksha_work1.jpeg" },
        { title: "Pressed Rose Crystal Letters", src: "assets/images/real-works/pratiksha_work2.jpeg" },
        { title: "Floral Resin Alphabet Charm", src: "assets/images/real-works/pratiksha_work3.jpeg" }
      ],
      review: "\"The resin finish looked beautiful and the custom initials felt really premium.\"",
      note: "Strong choice for personalized keychains, resin keepsakes, and customized letter gifts."
    },
    {
      id: "sanika",
      name: "Sanika",
      title: "Mandala & Pen Art Illustrator",
      image: "assets/images/profiles/spp.jpeg",
      price: "Pen art from Rs 179",
      email: "sanika.illustrates@craftified.in",
      location: "Library drawing zone",
      responseTime: "Usually replies in 1 day",
      priceRange: { min: 179, max: 1199, defaultValue: 499, step: 50 },
      rating: "4.8",
      reviews: 22,
      works: 33,
      bio: "Sanika creates fine-line black ink artwork, devotional designs, and decorative illustrations with strong pattern detail. Her pieces are ideal for wall art, gifts, and custom decor.",
      hobbies: ["Mandala art", "Pen drawing", "Devotional art", "Pattern design"],
      gallery: [
        { title: "Pattern Letter Artwork", src: "assets/images/real-works/sanika_work1.jpeg" },
        { title: "Detailed Mandala Krishna Art", src: "assets/images/real-works/sanika_work2.jpeg" },
        { title: "Decorative Flute Illustration", src: "assets/images/real-works/sanika_work3.jpeg" }
      ],
      review: "\"Her line work is very precise and the final drawing looks elegant and professional.\"",
      note: "Ideal for mandala drawings, pen art commissions, devotional designs, and decorative custom sketches."
    }
  ],
  mentors: [
    {
      name: "Aditya Verma",
      subject: "Physics",
      mode: "Mechanical Eng · Final Year",
      price: "Rs 149 / session",
      rating: "4.9",
      freeOption: "Matches your syllabus",
      availableDays: ["Mon","Wed","Fri"],
      image: "assets/images/profiles/aditya.png",
      description: "Cleared SPPU Physics with 9.2 CGPA — I'll help you do the same. Handles Doubt Solving, Exam Revision."
    },
    {
      name: "Riya Nair",
      subject: "Programming",
      mode: "Computer Eng · Third Year",
      price: "Rs 199 / hour",
      rating: "4.8",
      freeOption: "Free draft available",
      availableDays: ["Tue","Thu","Sat"],
      image: "assets/images/profiles/riya.png",
      description: "Specializes in C++ and Data Structures. Will help you clear all lab practicals and assignments."
    },
    {
      name: "Samyak Misal",
      subject: "Mathematics",
      mode: "Civil Eng · Second Year",
      price: "Rs 150 / session",
      rating: "5.0",
      freeOption: "First session free",
      availableDays: ["Mon","Tue","Thu"],
      image: "assets/images/profiles/samyak_mentor.png",
      description: "Master of integration and differentiation. I provide step-by-step notes for all M1/M2 topics."
    },
    {
      name: "Pratiksha",
      subject: "Graphics",
      mode: "Mechanical Eng · Third Year",
      price: "Rs 249 / session",
      rating: "4.7",
      freeOption: "Drafting sheets included",
      availableDays: ["Wed","Fri","Sat"],
      image: "assets/images/profiles/pratiksha_mentor.png",
      description: "Struggling with projections? I'll help you master Engineering Graphics with easy shortcuts."
    },
    {
      name: "Ishan Deshmukh",
      subject: "Mathematics",
      mode: "ENTC · Final Year",
      price: "Rs 199 / session",
      rating: "4.9",
      freeOption: "Group discounts",
      availableDays: ["Mon","Wed","Sat"],
      image: "assets/images/profiles/ishan.png",
      description: "Expert in M3 and Signal Processing. Simplified methods for complex university problems."
    },
    {
      name: "Ananya",
      subject: "Electronics",
      mode: "ENTC · Second Year",
      price: "Free",
      rating: "4.6",
      freeOption: "Completely Free",
      availableDays: ["Tue","Thu","Fri"],
      image: "assets/images/profiles/ananya.png",
      description: "Passionate about Basic Electronics. Helping juniors for free as part of the peer club."
    }
  ],
  marketplace: [
    {
      name: "College Blazer",
      description: "Well-kept formal blazer, worn only for two events at MITAOE. Good for presentations and placement drives.",
      price: "Rs 700",
      alternate: "Rent at Rs 149 per day",
      image: "assets/images/works/blazer.png",
      seller: "Aarav, final year",
      category: "clothing",
      size: "M"
    },
    {
      name: "Lab Coat",
      description: "Clean lab coat with MITAOE logo stitching, suitable for pharmacy or chemistry practicals.",
      price: "Rs 300",
      alternate: "Rent at Rs 99 per week",
      image: "assets/images/works/labcoat.png",
      seller: "Pooja, second year",
      category: "clothing",
      size: "L"
    },
    {
      name: "White College Shirt",
      description: "Plain white shirt in excellent condition, useful for uniform days and presentation events.",
      price: "Buy at Rs 250",
      alternate: "Rent at Rs 79 per day",
      image: "assets/images/works/shirt.png",
      seller: "Karan, first year",
      size: "Size M",
      category: "formals"
    },
    {
      name: "Chemistry Reference Book",
      description: "Complete Chemistry reference book for First Year B.Tech, MIT Academy of Engineering. Hand-written with all experiments verified. Manuals are for reference & help.",
      price: "Buy at Rs 150",
      alternate: "Rent at Rs 40/week",
      image: "assets/images/works/chem_manual.png",
      seller: "Gauri Gandre",
      category: "manuals",
      size: "FY B.Tech"
    },
    {
      name: "Physics Reference Book",
      description: "Official MITAOE Physics reference book. Neat diagrams and accurate readings. Slightly used but in great condition. Manuals are for reference & help.",
      price: "Buy at Rs 150",
      alternate: "Rent at Rs 40/week",
      image: "assets/images/works/phys_manual.png",
      seller: "Vishv Chavan",
      category: "manuals",
      size: "FY B.Tech"
    },
    {
      name: "Applied Mechanics Book",
      description: "Yellow cover Applied Mechanics reference book for MIT Academy of Engineering. Includes all drafting sheets and experimental data. Manuals are for reference & help.",
      price: "Buy at Rs 200",
      alternate: "Rent at Rs 50/week",
      image: "assets/images/works/mech_manual.png",
      seller: "Aditi",
      category: "manuals",
      size: "FY B.Tech"
    }
  ]
};

if (typeof module !== 'undefined') module.exports = campusCatalogue;
else window.campusCircleData = campusCatalogue;
