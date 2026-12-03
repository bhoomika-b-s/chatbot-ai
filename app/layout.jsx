import "./globals.css";

export const metadata = {
  title: "AI Chatbot",
  description: "A general-purpose AI chatbot built with Next.js, React and Tailwind CSS",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
