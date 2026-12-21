import React,{useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {createBrowserRouter,RouterProvider,Outlet,Link,useLocation} from 'react-router-dom';
import LandingPage from './LandingPage';
import Workspace from './Workspace';
import {Button} from '@/components/ui/button';
import './theme.css';
function Layout(){
 const location=useLocation();const previous=useRef(location.pathname);
 useEffect(()=>{if(previous.current!==location.pathname){previous.current=location.pathname;requestAnimationFrame(()=>{window.scrollTo(0,0);document.querySelector<HTMLElement>('main')?.focus({preventScroll:true})})}},[location.pathname]);
 return <Outlet/>;
}
const router=createBrowserRouter([{element:<Layout/>,children:[{path:'/',element:<LandingPage/>},{path:'/workspace',element:<Workspace/>},{path:'*',element:<main className="not-found"><h1>Let’s get you back on track.</h1><p>This page isn’t here. Your workspace is one click away.</p><Button asChild><Link to="/workspace">Open workspace</Link></Button></main>}]}]);
createRoot(document.getElementById('root')!).render(<React.StrictMode><RouterProvider router={router}/></React.StrictMode>);
