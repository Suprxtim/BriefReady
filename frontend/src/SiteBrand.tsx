import {Link} from 'react-router-dom';
import {Layers3} from 'lucide-react';
export function SiteBrand(){return <Link to="/" className="site-brand" aria-label="BriefReady home"><span><Layers3 size={23} strokeWidth={1.8}/></span>BriefReady<span className="brand-period">.</span></Link>}
