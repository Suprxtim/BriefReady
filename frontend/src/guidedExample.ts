import type {Item} from './review';

export const GUIDED_EXAMPLE_URL = '/workspace?example=guided';
export const GUIDED_BOOKING_QUOTE = 'Make class booking simple for visitors';

export const GUIDED_REQUEST = 'Build a three-page website for a gym: Home, Classes and Contact. The contact form should email our team. Make class booking simple for visitors. We will supply all text and photos by 10 February 2027. Launch by 20 February 2027. Budget is INR 24000. Include two revision rounds. No online payments.';

export const GUIDED_FOLLOW_UP = 'Confirm class bookings instantly when a spot is available. When a class reaches capacity, offer a waitlist. Launch by 27 February 2027. Maybe add a photo gallery if the budget allows.';

export function findGuidedBooking(items:Item[]){
 const start=GUIDED_REQUEST.indexOf(GUIDED_BOOKING_QUOTE);
 const end=start+GUIDED_BOOKING_QUOTE.length;
 return items.find(item=>item.included!==false&&item.quote&&(
  item.quote.includes(GUIDED_BOOKING_QUOTE)||(
   item.start!=null&&item.end!=null&&item.start>=start&&item.end<=end+1&&/\bbooking\b/i.test(item.quote)
  )
 ));
}
