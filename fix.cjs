const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(`              </div>
            )}
                </span>
                <div className="grid grid-cols-1 gap-1.5">`, `              </div>
            )}

            {/* Quick Demo Switcher Panel */}
            {!user && (
              <div className="pt-4 border-t border-[#801435]/60 space-y-2">
                <span className="text-[9.5px] text-[#D9C39E] font-bold block text-center uppercase tracking-wider opacity-90">
                  💡 {isAr ? 'مبدل الأدوار التجريبي' : 'EVALUATION SWITCHER'}
                </span>
                <div className="grid grid-cols-1 gap-1.5">`);

fs.writeFileSync('src/App.tsx', code);
