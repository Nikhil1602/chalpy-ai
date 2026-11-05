import { Navbar, HeroSection, ProblemSection, SolutionSection, FeaturesSection } from "@/components/landing";
import { ModelSecuritySection, CustomizationSection, HowItWorksSection, UseCasesSection } from "@/components/landing";
import { FinalCTASection, Footer } from "@/components/landing";
import Script from "next/script";

const DEMO_BOT_ID = process.env.NEXT_PUBLIC_DEMO_BOT_ID;

export default function Home() {

  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <Navbar />
      <HeroSection />
      <ProblemSection />
      <SolutionSection />
      <FeaturesSection />
      <ModelSecuritySection />
      <CustomizationSection />
      <HowItWorksSection />
      <UseCasesSection />
      <FinalCTASection />
      <Footer />
      {/* Live demo chatbot (optional): set NEXT_PUBLIC_DEMO_BOT_ID to one of your active bots. */}
      {DEMO_BOT_ID && <Script src="/widget.min.js" data-bot-id={DEMO_BOT_ID} strategy="afterInteractive" />}
    </div>
  );

}
