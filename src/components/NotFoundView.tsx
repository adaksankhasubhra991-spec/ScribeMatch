import React from 'react';
import { Home, ArrowLeft } from 'lucide-react';
import { Button } from './Button';

interface NotFoundViewProps {
  onGoHome: () => void;
  onGoBack: () => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ onGoHome, onGoBack }) => {
  return (
    <div className="surface-card rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto my-12 shadow-sm">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#F4D9B6] text-[#3E2A1F] mb-6 text-2xl font-bold">
        404
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold text-[#3E2A1F] mb-3">
        Page or Exam Request Not Found
      </h1>
      <p className="text-[#6B4426] mb-8 text-base leading-relaxed">
        We couldn’t find the page, exam request, or record you were looking for. It may have been removed, completed, or the link might be incorrect.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Button variant="primary" onClick={onGoHome} leftIcon={<Home className="w-4 h-4" />}>
          Return to Home
        </Button>
        <Button variant="secondary" onClick={onGoBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
          Go Back
        </Button>
      </div>
    </div>
  );
};
