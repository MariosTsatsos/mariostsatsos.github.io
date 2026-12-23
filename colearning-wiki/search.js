
(function(){var root=document.body.getAttribute('data-root'),q=document.getElementById('q'),hits=document.getElementById('hits'),data=null;
function show(){var s=q.value.trim().toLowerCase();hits.innerHTML='';if(!s||!data){hits.style.display='none';return}
 var found=data.filter(function(e){return (e.t+' '+e.s).toLowerCase().indexOf(s)>=0}).slice(0,8);
 found.forEach(function(e){var li=document.createElement('li'),a=document.createElement('a'),sm=document.createElement('small');
  a.href=root+e.u;a.textContent=e.t;sm.textContent=e.s;a.appendChild(sm);li.appendChild(a);hits.appendChild(li)});
 hits.style.display=found.length?'block':'none'}
q.addEventListener('input',show);q.addEventListener('focus',function(){if(data){show();return}
 fetch(root+'search.json').then(function(r){return r.json()}).then(function(d){data=d;show()})});
document.addEventListener('click',function(ev){if(!ev.target.closest('.search'))hits.style.display='none'})})();
