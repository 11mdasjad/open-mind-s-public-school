import {useState} from 'react';
import {ArrowUpRight,ArrowRight,ChevronLeft,ChevronRight,BookOpen,Lightbulb,Mic,GraduationCap,Sparkles,Orbit,Rocket,Star,Check,Heart,Palette,Leaf,FlaskConical,Calculator,Users,ShieldCheck,Download,Play} from 'lucide-react';
import {Modal} from './Modal';
const resources=[
  {title:'The story explorer',tag:'READ & IMAGINE',color:'mint',icon:BookOpen,age:'Ages 6–10',intro:'Every good story starts with a little curiosity.',steps:['Choose a short story and read it together.','Who is the main character? Draw them and write three words about them.','Describe the beginning, middle and end in one sentence each.','Imagine a different ending. Write it or tell it to someone at home.']},
  {title:'A pocket of science',tag:'LOOK & DISCOVER',color:'peach',icon:FlaskConical,age:'Ages 7–12',intro:'Become an observer of the everyday world.',steps:['Look at three fallen leaves in a safe outdoor space with an adult.','Draw each leaf and label its colour, shape and texture.','What is the same? What is different? Make two lists.','Write one question you would like to ask your science teacher. Wash your hands when finished.']},
  {title:'The number adventure',tag:'THINK & SOLVE',color:'purple',icon:Calculator,age:'Ages 6–10',intro:'There are patterns and puzzles everywhere.',steps:['Make a repeating pattern with three colours. Draw the next six shapes.','You have 12 pencils. Share them equally between 3 friends. How many does each get?','Find five objects around your home that have a rectangular shape.','Make up a number puzzle of your own and ask someone to solve it.']},
  {title:'Make something magic',tag:'DRAW & CREATE',color:'yellow',icon:Palette,age:'Ages 5–12',intro:'A blank page can become a whole new world.',steps:['Draw a place you would love to visit, real or imaginary.','Add three things that make your place special.','Give your creation a name and write a sentence about it.','Show your work to someone and explain the choices you made.']},
  {title:'Little acts of kindness',tag:'CARE & CONNECT',color:'peach',icon:Heart,age:'Ages 5–12',intro:'Small acts can brighten someone’s whole day.',steps:['Think of someone who helped you this week.','Write or draw a thank-you note for them.','Choose a small helpful task you can do at home.','At the end of the day, talk about how helping someone made you feel.']},
  {title:'My nature notebook',tag:'NOTICE & WONDER',color:'mint',icon:Leaf,age:'Ages 6–12',intro:'Slow down and discover the world around you.',steps:['With an adult, sit somewhere safe outside for five minutes.','Write down three things you can see and three sounds you can hear.','Sketch the sky and describe today’s weather.','Visit the same place another day. What has changed?']},
];
const questions=[{q:'Which part of a plant takes in water from the soil?',answers:['Leaves','Roots','Flowers'],correct:1},{q:'What comes next: 2, 4, 6, 8, …?',answers:['9','12','10'],correct:2},{q:'Which word means the opposite of “quiet”?',answers:['Loud','Small','Slow'],correct:0}];
function Doodle({type='orbit',className=''}:{type?:'orbit'|'rocket'|'star';className?:string}){const Icon=type==='rocket'?Rocket:type==='star'?Star:Orbit;return <Icon className={`edu-doodle ${className}`} strokeWidth={1} aria-hidden="true"/>}
export function HomePage({onAdmission,onTour,onPortal,notices}:{onAdmission:()=>void;onTour:()=>void;onPortal:()=>void;notices:any[]}){
  const [offset,setOffset]=useState(0),[resource,setResource]=useState<typeof resources[number]|null>(null),[quiz,setQuiz]=useState(false),[answers,setAnswers]=useState<number[]>([]);
  const visible=Array.from({length:4},(_,i)=>resources[(offset+i)%resources.length]);
  const index=answers.length,question=questions[index];
  return <main className="edu-home">
    <section className="edu-hero" aria-labelledby="hero-title">
      <Doodle className="doodle-one"/><Doodle type="rocket" className="doodle-two"/><Doodle className="doodle-three"/><Doodle type="star" className="doodle-four"/>
      <div className="edu-hero-heading"><span className="edu-eyebrow">A LITTLE CURIOSITY. A WORLD OF POSSIBILITY.</span><h1 id="hero-title">A brighter future<br className="edu-mobile-break"/> for your <span>kids<svg viewBox="0 0 180 18" aria-hidden="true"><path d="M4 13Q80 1 175 9M20 17Q90 8 158 14"/></svg><i/></span></h1><p><span>Let them wonder. Let them explore. Let them be themselves.</span></p><button className="edu-button" onClick={onAdmission}>Start their journey <span><ChevronRight size={17}/></span></button></div>
      <div className="edu-hero-scene">
        <div className="edu-kid girl"><span/><img src="/images/learning-girl.png" alt="Illustrative child with books and a school backpack" fetchPriority="high"/><div className="kid-sticker"><Sparkles size={20}/></div></div>
        <div className="edu-hero-middle"><p>Big ideas begin with little questions.<br/>We nurture curious minds through meaningful<br className="desktop-only"/> learning, creativity and everyday discovery.</p><div className="edu-belief"><span><Users size={23}/></span><div><strong>Every child.</strong><p>A different spark.<br/>A world of potential.</p></div></div><div className="edu-belief second"><span><GraduationCap size={24}/></span><div><strong>One open mind.</strong><p>A lifetime of learning<br/>starts right here.</p></div></div><svg className="edu-curved-arrow" viewBox="0 0 90 60" aria-hidden="true"><path d="M6 7Q20 55 77 44M64 35L78 44 66 53"/></svg></div>
        <div className="edu-kid boy"><span/><img src="/images/learning-boy.png" alt="Illustrative child holding books and an apple" fetchPriority="high"/><div className="kid-sticker"><BookOpen size={20}/></div></div>
      </div>
      <div className="edu-hero-foot"><span>GROWING MINDS. HAPPY HEARTS.</span><button onClick={onTour}><span><Play size={11} fill="currentColor"/></span> A glimpse of school life</button></div>
    </section>
    <section className="edu-programs" aria-labelledby="program-title">
      <div className="program-intro">
        <div><span className="edu-eyebrow">ROOM TO GROW</span><h2 id="program-title">More than a classroom.</h2></div>
        <p>Little experiences that build <br/>big possibilities.</p>
      </div>
      {[{icon:Lightbulb,title:'Creative thinking',text:'Give every “what if” a chance.',tone:'sun'},{icon:BookOpen,title:'Learning by doing',text:'Discover. Try. Understand.',tone:'book'},{icon:Mic,title:'Finding their voice',text:'The confidence to be heard.',tone:'voice'}].map((p,i)=><a className={`edu-program ${i===1?'featured':''}`} href="#/academics" key={p.title}>
        <span className={`program-art ${p.tone}`} aria-hidden="true"><p.icon size={36} strokeWidth={1.6}/></span>
        <h3>{p.title}</h3><p>{p.text}</p><span className="program-link">Explore learning</span>
      </a>)}
    </section>
    <section className="edu-resources edu-section" aria-labelledby="resources-title">
      <div className="edu-section-heading centered"><span className="edu-eyebrow">A LITTLE EXTRA INSPIRATION</span><h2 id="resources-title">Big adventures.<br className="resource-title-break"/> Little pages.</h2><p>Simple activities to keep their curiosity growing,<br className="resource-title-break"/> at school and at home.</p></div>
      <div className="resource-controls"><span><Sparkles size={18} aria-hidden="true"/> Made for curious minds</span><div><button aria-label="Previous resources" aria-controls="home-resources" onClick={()=>setOffset(current=>(current+resources.length-1)%resources.length)}><ChevronLeft size={20} aria-hidden="true"/></button><button aria-label="Next resources" aria-controls="home-resources" onClick={()=>setOffset(current=>(current+1)%resources.length)}><ChevronRight size={20} aria-hidden="true"/></button></div></div>
      <p className="discovery-sr-only" role="status">Showing {visible.map(r=>r.title).join(', ')}</p>
      <div className="edu-resource-grid" id="home-resources">{visible.map(r=><button className="edu-resource" key={r.title} aria-label={`Open ${r.title} activity, ${r.age}`} onClick={()=>setResource(r)}>
        <span className={`edu-book ${r.color}`}>
          <span className="book-brand">OPEN MIND'S <span>LITTLE EXPLORERS</span></span>
          <span className="book-tag">{r.tag}</span><strong>{r.title}</strong>
          <span className="book-art" aria-hidden="true"><r.icon size={73} strokeWidth={1.3}/><Star className="book-star" size={22}/><Sparkles className="book-spark" size={25}/></span>
          <span className="book-bottom">{r.age}<span>Free activity</span></span>
        </span>
        <span className="resource-caption"><span>Open activity</span><BookOpen size={19} aria-hidden="true"/></span>
      </button>)}</div>
    </section>
    <section className="edu-learning edu-section"><div className="edu-learning-copy"><span className="edu-eyebrow">REAL CONNECTIONS. EVERY DAY.</span><h2>A place to belong.<br/>The space to become.</h2><p>Learning comes alive when children feel seen, supported and excited to take part.</p><ul>{['Thoughtful questions and hands-on discovery','Friendships, teamwork and a sense of belonging','The confidence to try, make mistakes and grow'].map(t=><li key={t}><span><Check size={13}/></span>{t}</li>)}</ul><a href="#/about" className="edu-text-link">Get to know Open Mind's <ArrowUpRight size={16}/></a></div><div className="edu-learning-visual"><span className="learning-orbit"/><div className="edu-kid learning-kid"><span/><img src="/images/learning-boy.png" loading="lazy" alt="Illustrative young learner with a stack of books"/></div><span className="floating-note"><Heart size={17} fill="currentColor"/> Happy hearts learn best.</span><Doodle type="star" className="learning-star"/></div></section>
    <section className="edu-quiz-banner" aria-labelledby="quiz-title">
      <div className="edu-quiz-photo"><img src="/images/classroom.jpg" loading="lazy" alt="Illustrative classroom learning together"/><span><Users size={20} aria-hidden="true"/> Better, together.</span></div>
      <div className="edu-quiz-copy">
        <span className="edu-eyebrow">MAKE ROOM FOR A LITTLE FUN</span>
        <h2 id="quiz-title">Small questions.<br/>Big “aha!” moments.</h2>
        <p>A little thinking, a little play. Try three quick questions together and see what you discover.</p>
        <div className="quiz-invitation"><span><Sparkles size={18} aria-hidden="true"/> 3 questions · Learn through play</span><button className="edu-button orange" onClick={()=>{setAnswers([]);setQuiz(true)}}><Play size={18} aria-hidden="true"/> Try the mini quiz</button></div>
      </div>
    </section>
    <section className="edu-school-life edu-section" aria-labelledby="school-life-title">
      <div className="edu-section-heading row"><div><span className="edu-eyebrow">SO MUCH MORE TO DISCOVER</span><h2 id="school-life-title">A school day,<br/>full of possibility.</h2></div><a href="#/gallery" className="edu-button small">Explore school life</a></div>
      <div className="edu-life-grid">{[{image:'library.jpg',title:'A story for every imagination',text:'Read. Wonder. Discover.',icon:BookOpen},{image:'classroom.jpg',title:'Great ideas grow together',text:'Share. Listen. Learn.',icon:Users},{image:'campus.jpg',title:'Room for new possibilities',text:'Explore. Connect. Belong.',icon:Leaf}].map(p=><a href="#/facilities" className="edu-life-card" key={p.title}>
        <div className="edu-life-photo"><img src={'/images/'+p.image} loading="lazy" alt="Illustrative school-life photograph"/><span aria-hidden="true"><p.icon size={23}/></span></div>
        <p>{p.text}</p><h3>{p.title}</h3><span className="life-card-link">Discover our facilities</span>
      </a>)}</div>
    </section>
    <section className="edu-connect-grid"><article className="edu-connect-card"><span className="edu-eyebrow">YOUR SCHOOL, CONNECTED</span><h2>A little less searching.<br/>A lot more connection.</h2><p>Homework, progress and school updates.<br/>One place for the whole school community.</p><button className="edu-text-link" onClick={onPortal}>Open your school portal <ArrowUpRight size={15}/></button><div className="edu-role-links">{[['Student',GraduationCap],['Teacher',BookOpen],['Employee',Users],['Admin',ShieldCheck]].map(([name,Icon]:any)=><a key={name} href={`#/login/${name.toLowerCase()}`}><Icon size={23}/><span>{name}</span></a>)}</div></article><article className="edu-connect-card news"><span className="edu-eyebrow">THE SCHOOL NOTICE BOARD</span><h2>Little updates.<br/>Shared understanding.</h2>{notices.length?<div className="edu-latest-notices">{notices.slice(0,2).map(n=><a key={n.id} href="#/news"><small>{n.data.publishDate}</small><strong>{n.title}</strong><ArrowUpRight size={16}/></a>)}</div>:<p>New school announcements will appear here<br/>when they’re published. Stay connected.</p>}<a href="#/news" className="edu-text-link">Visit the notice board <ArrowUpRight size={15}/></a><Doodle type="rocket"/></article></section>
    <p className="edu-image-note">A vision for learning · Illustrative photography and original AI-generated portraits.</p>
    {resource&&<Modal title={resource.title} onClose={()=>setResource(null)}><div className="edu-resource-detail"><span className="edu-eyebrow">{resource.age} · A LITTLE EXPLORER ACTIVITY</span><p>{resource.intro}</p><ol>{resource.steps.map(step=><li key={step}>{step}</li>)}</ol><button className="edu-button" onClick={()=>{const text=[resource.title,resource.age,resource.intro,'',...resource.steps.map((s,i)=>`${i+1}. ${s}`),'',"Open Mind's Public School · Little Explorers"].join('\n');const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=resource.title.toLowerCase().replaceAll(' ','-')+'.txt';a.click();URL.revokeObjectURL(url)}}><Download size={16}/> Download activity</button></div></Modal>}
    {quiz&&<Modal title={question?'A little quiz. A big discovery.':'Look at you, little explorer!'} onClose={()=>setQuiz(false)}><div className="edu-quiz-dialog">{question?<><span className="edu-eyebrow">QUESTION {index+1} OF {questions.length}</span><div className="quiz-progress" aria-hidden="true">{questions.map((q,i)=><span key={q.q} className={i<=index?'filled':''}/>)}</div><h3 aria-live="polite">{question.q}</h3><div>{question.answers.map((a,i)=><button key={a} onClick={()=>setAnswers([...answers,i])}>{a}</button>)}</div></>:<><Sparkles size={36}/><h3>{answers.filter((a,i)=>a===questions[i].correct).length} of {questions.length} correct</h3><p>Every question is a chance to learn something new.</p><ol>{questions.map((q,i)=><li key={q.q}><strong>{q.q}</strong><span>{answers[i]===q.correct?'You got it!':'Keep exploring!'} {q.answers[q.correct]}.</span></li>)}</ol><button className="edu-button" onClick={()=>setAnswers([])}>Try again</button></>}</div></Modal>}
  </main>
}
