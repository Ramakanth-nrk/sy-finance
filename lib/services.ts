export type Service = { title: string; slug: string; category: string; description: string; detail: string; icon: string; documents: string[] }

const make = (title: string, category: string, description: string, icon: string, documents: string[]): Service => ({
  title, category, description, icon, documents, slug: title.toLowerCase().replaceAll(' ', '-'),
  detail: `Get clear, practical guidance for ${title.toLowerCase()}. Share your enquiry and our team will explain the next steps and help you understand the process.`,
})

const common = ['PAN Card', 'Identity Proof', 'Address Proof']
export const services: Service[] = [
  make('Personal Loan', 'Loan Services', 'Explore personal financing options with clear, one-to-one guidance.', 'wallet', [...common, 'Salary Slips (if applicable)', 'Bank Statements (if required)']),
  make('Business Loan', 'Loan Services', 'Guidance for business funding needs, from enquiry to next steps.', 'briefcase', [...common, 'Business Registration Proof (if applicable)', 'Bank Statements (if required)']),
  make('Home Loan', 'Loan Services', 'Understand home financing options and the documents commonly requested.', 'house', [...common, 'Income Proof (if applicable)', 'Property Documents (if required)']),
  make('Vehicle Loan', 'Loan Services', 'Explore vehicle finance options with support from our team.', 'car', [...common, 'Income Proof (if applicable)', 'Vehicle Quotation (if available)']),
  make('Education Loan', 'Loan Services', 'Get guidance for education-related financing enquiries.', 'graduation-cap', [...common, 'Admission or Fee Details (if available)', 'Income Proof (if applicable)']),
  make('CIBIL Score Assistance', 'CIBIL Services', 'Understand your credit profile and the steps you can take next.', 'chart', [...common, 'Credit Report (if available)']),
  make('Credit Report Review', 'CIBIL Services', 'Get help understanding the information shown in your credit report.', 'file', [...common, 'Credit Report (if available)']),
  make('Credit Report Dispute Guidance', 'CIBIL Services', 'Learn how to approach inaccurate or unfamiliar report information.', 'shield', [...common, 'Credit Report (if available)', 'Relevant Supporting Records']),
  make('Credit Consultation', 'CIBIL Services', 'Discuss credit-related questions with our support team.', 'message', [...common, 'Credit Report (if available)']),
  make('Health Insurance', 'Insurance Services', 'Explore health cover options and understand what to consider.', 'heart', [...common, 'Existing Policy (if applicable)']),
  make('Life Insurance', 'Insurance Services', 'Get guidance to understand life insurance options for your needs.', 'life', [...common, 'Existing Policy (if applicable)']),
  make('Motor Insurance', 'Insurance Services', 'Explore motor insurance options with straightforward assistance.', 'car', [...common, 'Vehicle Registration Certificate', 'Existing Policy (if applicable)']),
  make('Financial Consultation', 'Other Services', 'Talk through a financial question and get practical next-step guidance.', 'users', [...common]),
  make('General Financial Enquiry', 'Other Services', 'Tell us what you need help with and our team will guide you.', 'help', [...common]),
]

export const categories = ['Loan Services', 'CIBIL Services', 'Insurance Services', 'Other Services']
export const findService = (slug: string) => services.find((service) => service.slug === slug)
