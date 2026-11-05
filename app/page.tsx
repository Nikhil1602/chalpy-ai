import { Navbar, HeroSection, ProblemSection, SolutionSection, FeaturesSection } from "@/components/landing";
import { ModelSecuritySection, CustomizationSection, HowItWorksSection, UseCasesSection } from "@/components/landing";
import { FinalCTASection, Footer } from "@/components/landing";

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
    </div>
  );

}
