import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

const questions = [
  ['What happens after I submit an enquiry?', 'A member of our team will review your enquiry and contact you to understand what you need and explain possible next steps.'],
  ['Does submitting an enquiry check my eligibility?', 'No. This website does not perform automated eligibility checks or credit assessments. An enquiry is simply a way to ask our team for guidance.'],
  ['Will my loan or insurance be approved?', 'We cannot guarantee approval or a particular outcome. Any application, terms, and final decision are determined by the relevant financial institution or insurer.'],
  ['What documents should I prepare?', 'Each service page includes an indicative checklist. Requirements vary by service and institution; our team will confirm what is relevant to your enquiry.'],
  ['Can I submit documents or make a payment here?', 'No. This website does not collect document uploads or payments. Please wait for our team to explain any next steps.'],
  ['Is the enquiry form a loan application?', 'No. The enquiry form only helps our team understand how to respond. It is not a credit application.'],
]

export default function FAQPage() {
  return <main className="inner-page"><section className="page-hero"><span className="eyebrow">QUESTIONS, ANSWERED</span><h1>A little more <em>clarity.</em></h1><p>Some helpful information about how SY Financial Services works.</p></section><section className="section faq-section">{questions.map(([question, answer]) => <details className="faq-item" key={question}><summary>{question}<span>+</span></summary><p>{answer}</p></details>)}<div className="faq-contact"><p>Have another question?</p><Link href="/contact" className="text-link">Get in touch with our team <ArrowRight size={16} /></Link></div></section></main>
}
