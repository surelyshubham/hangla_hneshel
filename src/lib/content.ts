export type IssueCard = {
  title: string;
  issue: string;
  category: string;
  price: string;
  tone: "saffron" | "rose" | "sage";
};

export const featuredIssues: IssueCard[] = [
  { title: "রান্নাঘরের গল্প", issue: "বর্ষা সংখ্যা · ২০২৬", category: "ঋতুর রান্না", price: "₹১৪৯", tone: "saffron" },
  { title: "বাংলার মিষ্টিমুখ", issue: "বিশেষ সংখ্যা · ২০২৬", category: "মিষ্টি", price: "₹১৯৯", tone: "rose" },
  { title: "ঘরের উৎসব", issue: "শারদ সংখ্যা · ২০২৬", category: "উৎসব", price: "সাবস্ক্রিপশনে", tone: "sage" },
];
