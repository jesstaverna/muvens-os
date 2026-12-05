import {expect,it} from 'vitest';
import {legacyTrafficHref} from './traffic-navigation';
it('preserves old Meta and Google links and isolates platforms',()=>{expect(legacyTrafficHref({tab:'ads',brand:'guria',days:'14'})).toBe('/trafego?brand=guria&platform=meta&period=14');expect(legacyTrafficHref({tab:'google-ads',campaign:'1.2',gview:'funil'})).toBe('/trafego?brand=muvens&platform=google&campaign=1.2&gview=funil');expect(legacyTrafficHref({tab:'schedule'})).toBeNull();});
