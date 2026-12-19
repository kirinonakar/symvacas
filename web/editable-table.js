import {element,control} from './app-ui.js';
import {t} from './i18n.js';

export function visibleColumns(count,left,width,fixed){
  const size=Math.max(80,(width-fixed)/count);
  const first=Math.min(count-1,Math.max(0,Math.floor((left-fixed)/size)-1));
  const end=Math.min(count,Math.ceil((left+width-fixed)/size)+1);
  return {first,end,size};
}

// One spreadsheet surface for statistics, matrices, and vectors.
export function editableTable({rows,columns,value,onInput,onDeleteRow,onMoveColumn,onDeleteColumn,onRenameColumn,label,normalizePaste,viewport}) {
  const table=element('table','','editable-table'),colgroup=element('colgroup'),head=element('thead'),heading=element('tr'),body=element('tbody');
  // Fixed table layout needs explicit column sizes; cell min-width is unreliable.
  table.style.minWidth=`${columns.length*80+36+(onDeleteRow?36:0)}px`;
  if(onDeleteRow){const actionColumn=element('col');actionColumn.style.width='36px';colgroup.append(actionColumn);}
  const numberColumn=element('col');numberColumn.style.width='36px';colgroup.append(numberColumn);
  colgroup.append(...columns.map(()=>element('col')));
  table.setAttribute('aria-label',label);
  if(onDeleteRow)heading.append(element('th',''));
  heading.append(element('th','#'));
  columns.forEach((name,col)=>{
    const th=element('th',onRenameColumn?'':name);th.scope='col';
    if(onRenameColumn){const button=control(name,()=>onRenameColumn(col),'table-column-header');button.dataset.column=String(col);button.dataset.columnAction='rename';button.setAttribute('aria-label',`${t('Edit column header')}: ${name}`);th.append(button);}
    heading.append(th);
  });
  head.append(heading);
  // Column actions mirror the Android statistics table editor: move left, move right, delete.
  if((onMoveColumn||onDeleteColumn)&&columns.length>1){
    const actions=element('tr','','table-column-actions');
    if(onDeleteRow)actions.append(element('th',''));
    actions.append(element('th',''));
    columns.forEach((_,col)=>{
      const cell=element('th');
      if(onMoveColumn){
        const left=control('◀',()=>onMoveColumn(col,-1));
        left.disabled=col===0;left.dataset.column=String(col);left.dataset.columnAction='left';left.setAttribute('aria-label',t('Move column left'));
        const right=control('▶',()=>onMoveColumn(col,1));
        right.disabled=col===columns.length-1;right.dataset.column=String(col);right.dataset.columnAction='right';right.setAttribute('aria-label',t('Move column right'));
        cell.append(left,right);
      }
      if(onDeleteColumn){
        const remove=control('×',()=>onDeleteColumn(col));
        remove.dataset.column=String(col);remove.dataset.columnAction='delete';remove.setAttribute('aria-label',t('Delete column'));
        cell.append(remove);
      }
      actions.append(cell);
    });
    head.append(actions);
  }
  const virtual=!!viewport&&(rows>40||columns.length>12),rowHeight=40,rendered=new Map();let scheduled=null,windowKey='';
  const fixed=onDeleteRow?72:36;
  let range={first:0,end:columns.length,size:80};
  table.setAttribute('aria-rowcount',String(rows+head.children.length));
  if(virtual)table.classList.add('virtual-table');
  function makeRow(row){
    const tr=element('tr'),number=element('th',String(row+1));number.scope='row';
    tr.setAttribute('aria-rowindex',String(row+head.children.length+1));
    if(onDeleteRow){const td=element('td'),remove=control('×',()=>onDeleteRow(row));remove.setAttribute('aria-label',`${t('Delete')} ${row+1}`);td.className='table-row-action';td.append(remove);tr.append(td);}
    tr.append(number);
    tr.cellsByColumn=new Map();
    return tr;
  }
  function makeCell(row,col){
      const td=element('td'),input=element('input');
      input.value=value(row,col);input.dataset.row=String(row);input.dataset.column=String(col);
      input.setAttribute('aria-label',`${columns[col]}, ${row+1}`);
      input.autocomplete='off';input.spellcheck=false;input.size=1;
      input.oninput=()=>onInput(row,col,input.value,input);
      if(normalizePaste)input.onpaste=event=>{
        const text=event.clipboardData?.getData('text/plain');if(!text)return;
        const normalized=normalizePaste(text);if(normalized===text)return;
        event.preventDefault();input.setRangeText(normalized,input.selectionStart,input.selectionEnd,'end');input.oninput();
      };
      input.onkeydown=event=>{
        const delta={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[event.key];
        if(!delta||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
        event.preventDefault();event.stopPropagation();
        const target=row+delta[0],column=col+delta[1];
        if(virtual&&target>=0&&target<rows&&column>=0&&column<columns.length){
          if(!rendered.has(target))viewport.scrollTop=(head.offsetHeight||60)+target*rowHeight;
          if(column<range.first||column>=range.end)viewport.scrollLeft=column*range.size;
          renderWindow();
        }
        const next=table.querySelector(`input[data-row="${target}"][data-column="${column}"]`);
        if(next){next.focus({preventScroll:true});next.select();next.scrollIntoView?.({block:'nearest',inline:'nearest'});}
      };
      td.append(input);
      return td;
  }
  function fillRow(tr,row,focused=-1){
    const cells=tr.cellsByColumn,wanted=[];
    for(let col=range.first;col<range.end;col++)wanted.push(col);
    if(focused>=0&&focused<range.first)wanted.unshift(focused);
    if(focused>=range.end)wanted.push(focused);
    // Remove only obsolete cells. Detaching a focused input loses its selection and IME.
    for(const [col,td] of cells)if(col!==focused&&(col<range.first||col>=range.end)){
      td.remove();cells.delete(col);
    }
    for(const gap of tr.querySelectorAll('.column-gap'))gap.remove();
    let index=onDeleteRow?2:1,previous=0;
    function skip(count){
      if(count<=0)return;
      const gap=element('td','','column-gap');
      gap.setAttribute('aria-hidden','true');gap.colSpan=count;
      tr.insertBefore(gap,tr.children[index++]||null);
    }
    for(const col of wanted){
      skip(col-previous);
      if(!cells.has(col)){
        const td=makeCell(row,col);cells.set(col,td);
        tr.insertBefore(td,tr.children[index]||null);
      }
      index++;previous=col+1;
    }
    skip(columns.length-previous);
  }
  function renderWindow(){
    const first=Math.max(0,Math.floor((viewport.scrollTop-(head.offsetHeight||60))/rowHeight)-3);
    const count=Math.ceil((viewport.clientHeight||300)/rowHeight)+7;
    const start=Math.min(first,Math.max(0,rows-count)),end=Math.min(rows,start+count),wanted=new Set();
    const active=document.activeElement,activeRow=table.contains(active)&&active.dataset.row!==undefined?Number(active.dataset.row):-1;
    const focused=activeRow>=0?Number(active.dataset.column):-1;
    const old=range;
    range=visibleColumns(columns.length,viewport.scrollLeft||0,viewport.clientWidth||800,fixed);
    const key=[start,end,activeRow,focused,range.first,range.end].join(':');
    if(key===windowKey)return;windowKey=key;
    const horizontal=range.first!==old.first||range.end!==old.end;
    for(let row=start;row<end;row++)wanted.add(row);
    if(activeRow>=0)wanted.add(activeRow);
    const nodes=[];let previous=0;
    for(const row of [...wanted].sort((a,b)=>a-b)){
      if(row>previous){const spacer=element('tr'),cell=element('td');spacer.setAttribute('aria-hidden','true');cell.colSpan=columns.length+1+(onDeleteRow?1:0);cell.style.height=`${(row-previous)*rowHeight}px`;cell.className='table-row-spacer';spacer.append(cell);nodes.push(spacer);}
      const tr=rendered.get(row)||makeRow(row),pin=row===activeRow?focused:-1;
      if(horizontal||tr.pin!==pin){fillRow(tr,row,pin);tr.pin=pin;}
      rendered.set(row,tr);nodes.push(tr);previous=row+1;
    }
    if(previous<rows){const spacer=element('tr'),cell=element('td');spacer.setAttribute('aria-hidden','true');cell.colSpan=columns.length+1+(onDeleteRow?1:0);cell.style.height=`${(rows-previous)*rowHeight}px`;cell.className='table-row-spacer';spacer.append(cell);nodes.push(spacer);}
    for(const child of [...body.children])if(!nodes.includes(child))child.remove();
    nodes.forEach((node,index)=>{if(body.children[index]!==node)body.insertBefore(node,body.children[index]||null);});
    for(const row of rendered.keys())if(!wanted.has(row))rendered.delete(row);
  }
  function schedule(){if(scheduled===null)scheduled=requestAnimationFrame(()=>{scheduled=null;renderWindow();});}
  table.append(colgroup,head,body);
  if(virtual){
    renderWindow();viewport.addEventListener('scroll',schedule,{passive:true});table.addEventListener('focusout',schedule);
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    observer?.observe(viewport);
    table.refreshEditableTable=()=>renderWindow();
    table.disposeEditableTable=()=>{observer?.disconnect();viewport.removeEventListener('scroll',schedule);table.removeEventListener('focusout',schedule);if(scheduled!==null)cancelAnimationFrame(scheduled);};
  }else for(let row=0;row<rows;row++){const tr=makeRow(row);fillRow(tr,row);body.append(tr);}
  return table;
}
