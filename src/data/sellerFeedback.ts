export interface SellerFeedbackReview {
  id: string;
  buyer: string;
  date: string;
  year: 2024 | 2025 | 2026;
  rating: number;
  item: string;
  comment: string;
}

export const SELLER_FEEDBACK_REVIEWS: SellerFeedbackReview[] = [
  {
    id: 'fb-0',
    buyer: 'Anthony M.',
    date: 'December 2026',
    year: 2026,
    rating: 5,
    item: 'The North Face McMurdo Down Parka',
    comment:
      'Arrived ahead of schedule in factory-sealed retail packaging. Genuine retail MSRP pricing and seamless UPS tracking.',
  },
  {
    id: 'fb-1',
    buyer: 'Marcus D.',
    date: 'November 2026',
    year: 2026,
    rating: 5,
    item: 'Air Jordan 14 Retro "Black Toe"',
    comment:
      'Authentic deadstock pair arrived double-boxed in 3 days with UPS tracking. Exact retail MSRP price with zero markup.',
  },
  {
    id: 'fb-2',
    buyer: 'Elena R.',
    date: 'November 2026',
    year: 2026,
    rating: 5,
    item: 'Nike Sportswear Club Fleece Crewneck Sweater — Midnight Navy',
    comment:
      'True to size, factory tags attached, and shipped the same afternoon. Best official Nike & Jordan seller on the platform.',
  },
  {
    id: 'fb-3',
    buyer: 'Devon K.',
    date: 'October 2026',
    year: 2026,
    rating: 5,
    item: 'The North Face Mountain Light FUTURELIGHT Jacket',
    comment:
      'Packaging was immaculate and delivery was free via UPS Ground. Easy checkout and live tracking updates from start to finish.',
  },
  {
    id: 'fb-4',
    buyer: 'Jordan H.',
    date: 'December 2025',
    year: 2025,
    rating: 5,
    item: 'The North Face McMurdo Down Parka',
    comment:
      'Ordered in time for winter and received via FedEx Express in two days. 100% genuine North Face outerwear at retail.',
  },
  {
    id: 'fb-5',
    buyer: 'Kelsey P.',
    date: 'July 2025',
    year: 2025,
    rating: 5,
    item: 'Air Jordan 12 Retro "White / Black Metallic"',
    comment:
      'Cleanest pair of 12s straight from retail stock. Box arrived completely uncrushed thanks to double-box shipping.',
  },
  {
    id: 'fb-6',
    buyer: 'Derrick B.',
    date: 'December 2024',
    year: 2024,
    rating: 5,
    item: 'Air Jordan 11 Retro "Concord"',
    comment:
      'Been ordering from A1 Retail since their 2024 launch. Never had a single issue with sizing, authenticity, or shipping speed.',
  },
  {
    id: 'fb-7',
    buyer: 'Brandon J.',
    date: 'January 2024',
    year: 2024,
    rating: 5,
    item: 'Air Jordan 4 Retro "White Cement"',
    comment:
      'First purchase when the store opened in January 2024 — deadstock authentic at official MSRP and delivered right on time.',
  },
];
