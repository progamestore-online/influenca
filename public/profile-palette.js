// Actual buttons, not a decorative swatch contained in a label for a select.
// Choice IDs remain canonical and keyboard/touch use the same click path.
const colors=new Set(['hair','skin','nails','eyeShadow']);
const direct=new Set(['eyeLiner','lowerLiner','lipFinish','lipLiner','blush']);
export const colorControl=key=>colors.has(key)||/Color$/.test(key);
export const directControl=key=>colorControl(key)||direct.has(key);
export function lookChoiceButtons(key,choices,value,label,translate,escape){
 const color=colorControl(key);
 const correct=choices[value]??choices[0];
 return `<div class="look-choice-group${color?' look-color-group':''}" role="group" aria-label="${escape(translate(label))}" data-look-choice-group="${escape(key)}"><div class="look-choice-label"><span>${escape(translate(label))}</span><strong data-look-choice-current>${escape(translate(correct[0]))}</strong></div><div class="look-choice-buttons">${choices.map(([name,paint],i)=>`<button type="button" class="look-choice${color?' look-color-choice':''}" data-look-choice="${escape(key)}" data-look-index="${i}" aria-label="${escape(translate(name))}" aria-pressed="${i===value}"${color?` title="${escape(translate(name))}" style="--choice-color:${escape(paint)}"`:''}>${color?'<span aria-hidden="true" class="look-choice-chip"></span>':escape(translate(name))}</button>`).join('')}</div></div>`;
}
export function updateLookChoices(root,look,choices,translate){
 for(const group of root.querySelectorAll('[data-look-choice-group]')){
  const key=group.dataset.lookChoiceGroup,index=look[key]??0,current=group.querySelector('[data-look-choice-current]');
  if(current)current.textContent=translate(choices[key]?.[index]?.[0]??'');
  for(const button of group.querySelectorAll('button[data-look-choice]'))button.setAttribute('aria-pressed',String(Number(button.dataset.lookIndex)===index));
 }
}
