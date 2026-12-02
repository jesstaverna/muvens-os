import {describe,it,expect} from 'vitest';
import {groupRecommendations,type RecommendationRow} from './market-recommendations';
const row:RecommendationRow={score:75,source:'google_maps',status:'analisado',recommended_service:'site_institucional',prospect_campaigns:{niche:'Contabilidade',city:'Curitiba'}};
describe('Market recommendations',()=>{it('groups eligible prospectos strictly above 60 by niche, city and service',()=>{expect(groupRecommendations([row,{...row,score:65},{...row,score:60},{...row,source:'inbound'},{...row,status:'descartado'},{...row,prospect_campaigns:null}])).toEqual([{niche:'Contabilidade',city:'Curitiba',service:'site_institucional',count:2,average:70}]);});});
