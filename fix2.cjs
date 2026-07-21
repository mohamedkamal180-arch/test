const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(`                  <div />
                </button>
{/* Gate Security */}`, `                  <div />
                </button>
              )}

              {/* Gate Security */}`);

fs.writeFileSync('src/App.tsx', code);
