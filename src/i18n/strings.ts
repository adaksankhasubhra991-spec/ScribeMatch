import type { AppLanguage } from '../types/schema';

export interface AppStrings {
  skipToMain: string;
  demoModeLabel: string;
  demoModeSub: string;
  roleStudentBtn: string;
  roleVolunteerBtn: string;
  roleCoordinatorBtn: string;
  signInScreenBtn: string;
  resetDemoBtn: string;
  simulateErrorBtn: string;
  installAppBtn: string;
  navMyRequests: string;
  navNewRequest: string;
  navMySchedule: string;
  navOpenRequests: string;
  navAvailability: string;
  navCoordinatorDashboard: string;
  highContrastLabel: string;
  highContrastOn: string;
  highContrastOff: string;
  textSizeLabel: string;
  languageLabel: string;
  onboardingKicker: string;
  onboardingHeading: string;
  onboardingSub: string;
  onboardingSafetyTitle: string;
  onboardingSafetyBody: string;
  onboardingContinueStudent: string;
  onboardingContinueVolunteer: string;
  onboardingContinueCoordinator: string;
  studentRequestsHeading: string;
  studentRequestsSubPrefix: string;
  newExamRequestBtn: string;
  volunteerBrowseHeading: string;
  volunteerBrowseSub: string;
  availabilityHeading: string;
  availabilitySub: string;
  scheduleHeading: string;
  scheduleSub: string;
  coordinatorHeading: string;
  coordinatorSubPrefix: string;
  privacyHeading: string;
  privacyDesc: string;
  deleteAccountBtn: string;
  footerNoticeTitle: string;
  footerNoticeBody: string;
}

export const STRINGS: Record<AppLanguage, AppStrings> = {
  en: {
    skipToMain: 'Skip to main content',
    demoModeLabel: 'Demo mode',
    demoModeSub: 'Fictional demo accounts & exams only · No real sign-in or external messages',
    roleStudentBtn: 'Student view',
    roleVolunteerBtn: 'Volunteer view',
    roleCoordinatorBtn: 'Coordinator view',
    signInScreenBtn: 'Sign-in screen',
    resetDemoBtn: 'Reset demo',
    simulateErrorBtn: 'Simulate error',
    installAppBtn: 'Install app',
    navMyRequests: 'My Requests',
    navNewRequest: 'New Request',
    navMySchedule: 'My Schedule',
    navOpenRequests: 'Open Requests',
    navAvailability: 'My Availability',
    navCoordinatorDashboard: 'Coordinator',
    highContrastLabel: 'High contrast',
    highContrastOn: 'On',
    highContrastOff: 'Off',
    textSizeLabel: 'Text size',
    languageLabel: 'Language',
    onboardingKicker: 'Sign-in & Role Setup (Demo Placeholder for Amplify Auth)',
    onboardingHeading: 'Choose how you will use ScribeMatch',
    onboardingSub:
      'Select a role and a clearly labelled demo account below to explore the exam scribe workflow without creating real credentials.',
    onboardingSafetyTitle: 'Safety, Privacy & Exam Body Rules',
    onboardingSafetyBody:
      'ScribeMatch is a coordination tool only and does not certify scribes or grant exam permissions. Always confirm scribe eligibility with your exam body. Do not enter government ID numbers, disability certificates, or medical diagnoses anywhere in this app.',
    onboardingContinueStudent: 'Continue as Student',
    onboardingContinueVolunteer: 'Continue as Volunteer',
    onboardingContinueCoordinator: 'Continue as Coordinator',
    studentRequestsHeading: 'My Exam Requests',
    studentRequestsSubPrefix: 'Signed in as',
    newExamRequestBtn: 'New exam request',
    volunteerBrowseHeading: 'Browse Open Exam Requests',
    volunteerBrowseSub:
      'Filter requests by city, language, subject, or exam date. Conflicting time slots are clearly flagged and prevented.',
    availabilityHeading: 'Availability Windows & Match Alerts',
    availabilitySub: 'Save times you can scribe so matching requests trigger an in-app alert.',
    scheduleHeading: 'My Schedule',
    scheduleSub:
      'Upcoming matches within 7 days are highlighted first. Download a free .ics file for calendar reminders.',
    coordinatorHeading: 'Coordinator Oversight & Verification',
    coordinatorSubPrefix: 'Signed in as',
    privacyHeading: 'Account & Data Deletion',
    privacyDesc:
      'You can permanently delete your demo profile, contact details, availability windows, and active requests or claims from this session.',
    deleteAccountBtn: 'Delete my account & data',
    footerNoticeTitle: 'Important Notice:',
    footerNoticeBody:
      'ScribeMatch is a coordination tool only and does not certify scribes or grant exam permissions. Students and guardians must confirm scribe eligibility rules with their exam body. Volunteers confirm they are 18+, and all meetings take place strictly at the official exam venue. No ID numbers, medical details, or disability certificates are collected.',
  },
  hi: {
    skipToMain: 'मुख्य सामग्री पर जाएं',
    demoModeLabel: 'डेमो मोड',
    demoModeSub: 'केवल काल्पनिक डेमो खाते और परीक्षाएं · कोई वास्तविक साइन-इन नहीं',
    roleStudentBtn: 'छात्र दृश्य',
    roleVolunteerBtn: 'स्वयंसेवक दृश्य',
    roleCoordinatorBtn: 'समन्वयक दृश्य',
    signInScreenBtn: 'साइन-इन स्क्रीन',
    resetDemoBtn: 'डेमो रीसेट',
    simulateErrorBtn: 'त्रुटि जांचें',
    installAppBtn: 'ऐप इंस्टॉल करें',
    navMyRequests: 'मेरे अनुरोध',
    navNewRequest: 'नया अनुरोध',
    navMySchedule: 'मेरा कार्यक्रम',
    navOpenRequests: 'खुले अनुरोध',
    navAvailability: 'मेरी उपलब्धता',
    navCoordinatorDashboard: 'समन्वयक डैशबोर्ड',
    highContrastLabel: 'उच्च कंट्रास्ट',
    highContrastOn: 'चालू',
    highContrastOff: 'बंद',
    textSizeLabel: 'फ़ॉन्ट आकार',
    languageLabel: 'भाषा',
    onboardingKicker: 'साइन-इन एवं भूमिका चयन (डेमो प्लेसहोल्डर)',
    onboardingHeading: 'ScribeMatch का उपयोग करने का तरीका चुनें',
    onboardingSub:
      'बिना वास्तविक खाते के परीक्षा लेखक (स्क्राइब) समन्वय प्रक्रिया देखने के लिए नीचे एक भूमिका और डेमो खाता चुनें।',
    onboardingSafetyTitle: 'सुरक्षा, गोपनीयता और परीक्षा नियम',
    onboardingSafetyBody:
      'ScribeMatch केवल एक समन्वय उपकरण है और यह लेखक को प्रमाणित नहीं करता या परीक्षा अनुमति नहीं देता। कृपया अपने परीक्षा बोर्ड से नियमों की पुष्टि करें। सरकारी आईडी, विकलांगता प्रमाणपत्र या चिकित्सीय विवरण दर्ज न करें।',
    onboardingContinueStudent: 'छात्र के रूप में जारी रखें',
    onboardingContinueVolunteer: 'स्वयंसेवक के रूप में जारी रखें',
    onboardingContinueCoordinator: 'समन्वयक के रूप में जारी रखें',
    studentRequestsHeading: 'मेरे परीक्षा अनुरोध',
    studentRequestsSubPrefix: 'साइन-इन खाता:',
    newExamRequestBtn: 'नया परीक्षा अनुरोध',
    volunteerBrowseHeading: 'खुले परीक्षा अनुरोध देखें',
    volunteerBrowseSub:
      'शहर, भाषा, विषय या परीक्षा तिथि के अनुसार अनुरोध फ़िल्टर करें। समय टकराव वाले स्लॉट स्पष्ट रूप से दिखाए और रोके जाते हैं।',
    availabilityHeading: 'उपलब्धता समय और मिलान अलर्ट',
    availabilitySub: 'अपना उपलब्ध समय सहेजें ताकि मेल खाने वाले अनुरोधों पर अलर्ट मिल सके।',
    scheduleHeading: 'मेरा कार्यक्रम',
    scheduleSub:
      'अगले 7 दिनों की आगामी परीक्षाएं सबसे पहले दिखाई गई हैं। कैलेंडर रिमाइंडर के लिए निःशुल्क .ics फ़ाइल डाउनलोड करें।',
    coordinatorHeading: 'समन्वयक समीक्षा एवं सत्यापन',
    coordinatorSubPrefix: 'साइन-इन खाता:',
    privacyHeading: 'खाता और डेटा हटाना',
    privacyDesc:
      'आप इस सत्र से अपनी डेमो प्रोफ़ाइल, संपर्क विवरण, उपलब्धता समय और सक्रिय अनुरोध या दावे स्थायी रूप से हटा सकते हैं।',
    deleteAccountBtn: 'मेरा खाता और डेटा हटाएं',
    footerNoticeTitle: 'महत्वपूर्ण सूचना:',
    footerNoticeBody:
      'ScribeMatch केवल एक समन्वय उपकरण है और यह लेखक को प्रमाणित नहीं करता या परीक्षा अनुमति नहीं देता। छात्रों और अभिभावकों को अपने परीक्षा बोर्ड से नियमों की पुष्टि करनी होगी। स्वयंसेवक 18+ होने की पुष्टि करते हैं और सभी मुलाकातें केवल परीक्षा केंद्र पर होती हैं।',
  },
};
