// The big list of small things to do. Each group belongs to a kind of spot, zone or ride;
// the orange button offers the next one on the list every time you tap it.
// One entry is [button label, emoji shown over your head, pose, message]. Add a line to add a thing to do!
// Poses: 0 stand, 3 sit, 5 dance, 6 wave, 7 cheer, 8 bend down, 12 spin, 13 lie down, 14 jumping jacks, 15 handstand, 16 hop, 17 cartwheel
export const THINGS = {
  // ----- while sitting -----
  bench: { where: 'sitting on a bench', list: [
    ['Read a book', '📖', 3, 'You read a chapter about a brave armadillo.'],
    ['Watch the clouds', '☁️', 3, 'That cloud looks just like a longhorn.'],
    ['Feed the sparrows', '🐦', 3, 'Three little sparrows hop over to say thanks.'],
    ['Tie your shoes', '👟', 3, 'Double knots. Ready to run!'],
    ['Count the cars', '🚗', 3, 'One, two, three… seven cars and a golf cart.']] },
  swing: { where: 'on a swing', list: [
    ['Swing higher', '🤸', 4, 'Higher! You can almost touch the treetops.'],
    ['Lean way back', '🙃', 4, 'The whole world is upside down.'],
    ['Twist the chains', '🌀', 4, 'Wheee, spinning back the other way!']] },
  table: { where: 'sitting at a picnic table', list: [
    ['Have a picnic', '🥪', 3, 'Sandwiches, grapes and lemonade. Delicious.'],
    ['Play cards', '🃏', 3, 'Go fish! You got a pair of sevens.'],
    ['Draw a picture', '🖍️', 3, 'You drew the lake with a duck on it.'],
    ['Fold a paper plane', '✈️', 3, 'A perfect fold. It glides across the table.'],
    ['Play checkers', '🔴', 3, 'King me!']] },
  // ----- things standing around the neighbourhood -----
  bin: { where: 'at a bin in a park', list: [
    ['Throw away litter', '🗑️', 8, 'The park looks better already. Thank you!'],
    ['Recycle a bottle', '♻️', 8, 'Clink! Into the recycling it goes.']] },
  mail: { where: 'at a mailbox', list: [
    ['Check the mail', '📬', 8, 'A postcard from Grandma!'],
    ['Mail a postcard', '✉️', 6, 'Off it goes. See you soon, postcard.'],
    ['Raise the flag', '🚩', 6, 'Flag up, so the mail carrier knows.']] },
  stopsign: { where: 'at a stop sign', list: [
    ['Look both ways', '👀', 0, 'Left, right, left again. All clear!'],
    ['Count to ten', '🔟', 0, '…eight, nine, ten. Ready or not!']] },
  lamp: { where: 'at a street lamp', list: [
    ['Play hide and seek', '🙈', 8, 'You are hiding very well behind this very thin pole.'],
    ['Spin around the pole', '🌀', 12, 'Round and round. Now the street is wobbly.']] },
  sign: { where: 'at a street-name sign', list: [
    ['Read the street sign', '🪧', 0, 'Now you know exactly where you are.']] },
  fitness: { where: 'at a fitness station on the trail', list: [
    ['Do pull-ups', '💪', 7, 'One… two… three! Strong arms.'],
    ['Walk the balance beam', '🤸', 16, 'Arms out. You made it to the end.'],
    ['Stretch', '🧘', 8, 'Touch your toes. Aaah.'],
    ['Do jumping jacks', '⭐', 14, 'Ten jumping jacks. Your heart is thumping!'],
    ['Do push-ups', '💪', 13, 'Down and up, down and up.']] },
  goal: { where: 'at a soccer goal', list: [
    ['Take a penalty kick', '⚽', 7, 'Top corner. Goooal!'],
    ['Be the goalie', '🧤', 14, 'What a save!'],
    ['Juggle the ball', '⚽', 16, 'Seven touches in a row. New record.']] },
  net: { where: 'at a tennis or volleyball net', list: [
    ['Serve an ace', '🎾', 7, 'Whoosh. Nobody could reach that one.'],
    ['Hit a rally', '🏐', 14, 'Back and forth, back and forth.'],
    ['Jump the net', '🤸', 16, 'Cleared it with room to spare.']] },
  ramp: { where: 'at the skate park ramp', list: [
    ['Drop in', '🛹', 7, 'Down one side and up the other.'],
    ['Slide down the ramp', '😄', 3, 'It is a giant slide if you sit down.']] },
  spring: { where: 'at a spring rider in a playground', list: [
    ['Bounce', '🐴', 16, 'Boing, boing, boing!'],
    ['Giddy up', '🤠', 7, 'Yeehaw! Fastest spring horse in Texas.']] },
  // ----- real park things people mapped on OpenStreetMap -----
  merry: { where: 'at the merry-go-round in a playground', list: [
    ['Spin the merry-go-round', '🌀', 12, 'Round and round! The whole park is a blur.'],
    ['Hop on for a ride', '😄', 12, 'Hold on tight… wheee!']] },
  climb: { where: 'at the spiderweb climber in a playground', list: [
    ['Climb the spiderweb', '🕸️', 16, 'You made it all the way to the top!'],
    ['Wave from the top', '👋', 6, 'Hello down there!']] },
  bubbler: { where: 'at a drinking fountain in a park', list: [
    ['Take a sip', '💧', 8, 'Ahh, cool water. Just right on a hot day.'],
    ['Fill your water bottle', '🚰', 8, 'Full to the top for the trail.']] },
  fountain: { where: 'at a fountain', list: [
    ['Make a wish', '🪙', 8, 'Plink! Your wish is a secret.'],
    ['Listen to the water', '👂', 0, 'Splish, splash, trickle. So calm.']] },
  statue: { where: 'at a statue', list: [
    ['Look up at the statue', '🗿', 0, 'Someone made this by hand. Look at all the details!'],
    ['Strike the same pose', '🤸', 7, 'Hold still… you look just like a statue!']] },
  bleachers: { where: 'at the bleachers by a field', list: [
    ['Cheer for the team', '📣', 7, 'Go, team, go!'],
    ['Do the wave', '🙌', 7, 'The whole crowd joins in!']] },
  flagpole: { where: 'at a flagpole', list: [
    ['Salute the flag', '🫡', 6, 'The Lone Star flag waves back.'],
    ['Say the pledge', '🇺🇸', 0, 'Hand on your heart.']] },
  monument: { where: 'at a welcome sign', list: [
    ['Read the sign', '🪧', 0, 'Welcome! You read every word.']] },
  shelter: { where: 'beside a pavilion picnic table', list: [
    ['Throw a birthday party', '🎂', 7, 'Happy birthday to… everybody!'],
    ['Play charades', '🎭', 5, 'Is it a kangaroo? It is a kangaroo.'],
    ['Tell a story', '📚', 6, 'Once upon a time, in Brushy Creek…']] },
  // ----- extra things at real places (after the main thing at the door) -----
  horn: { where: 'at a fire truck', list: [
    ['Try on a helmet', '⛑️', 7, 'It is a bit big, but you look ready.'],
    ['Spray the hose', '💦', 6, 'Whoosh! The flower bed got a drink.', 'splash'],
    ['Climb the ladder', '🪜', 16, 'What a view from up here.']] },
  bus: { where: 'at a school bus', list: [
    ['Sit in the driver\'s seat', '🚌', 3, 'Next stop: the playground!'],
    ['Sing the bus song', '🎶', 5, 'The wheels on the bus go round and round…']] },
  bell: { where: 'at a school or church door', list: [
    ['Draw with chalk', '🖍️', 8, 'A sunny drawing! Walk across it to smudge it.', 'chalk'],
    ['Play four square', '🟦', 14, 'You are in the king square!'],
    ['Do show and tell', '🧸', 6, 'Everyone loved your shiny rock.'],
    ['Listen to the music', '🎵', 0, 'Somebody inside is practising a song.']] },
  sample: { where: 'at the H-E-B door', list: [
    ['Ride the pony ride', '🐴', 16, 'One quarter, one wobbly pony, one big smile.'],
    ['Weigh a watermelon', '🍉', 8, 'Twenty-two pounds. That is a lot of watermelon.'],
    ['Smell the flowers', '💐', 8, 'The ones by the door smell like summer.'],
    ['Say hi to the greeter', '👋', 6, 'Howdy! Have a great day.']] },
  treat: { where: 'at a restaurant door', list: [
    ['Order at the counter', '🧾', 6, 'One of everything, please. Just kidding.'],
    ['Refill your lemonade', '🥤', 7, 'Fizz. All the way to the top.']] },
  lolly: { where: 'at a bank door', list: [
    ['Count your coins', '🪙', 8, 'Four quarters, three dimes and a button.']] },
  sticker: { where: 'at a shop door', list: [
    ['Window shop', '🛍️', 0, 'So many things to look at.'],
    ['Try on sunglasses', '🕶️', 7, 'Very cool. Extremely cool.']] },
  // ----- Great Oaks Elementary School (see school.js) -----
  foursquare: { where: 'on the blacktop at Great Oaks Elementary', list: [
    ['Play four square', '🟨', 16, 'A tricky corner shot! You are king of the square.'],
    ['Bounce the ball 20 times', '🏐', 16, '…18, 19, 20! A new record.']] },
  hopscotch: { where: 'on the blacktop at Great Oaks Elementary', list: [
    ['Play hopscotch', '🦶', 16, 'One foot, two feet, turn around and back again.'],
    ['Hop it backwards', '🙃', 16, 'Backwards hopscotch. Wobbly, but you made it.']] },
  tether: { where: 'at the tetherball pole at Great Oaks Elementary', list: [
    ['Play tetherball', '🏐', 14, 'Round and round… wrapped up tight. You win!']] },
  sail: { where: 'under a blue shade sail at Great Oaks Elementary', list: [
    ['Cool off in the shade', '⛱️', 3, 'Much better under the big blue sail.']] },
  garden: { where: 'in the school garden at Great Oaks Elementary', list: [
    ['Water the school garden', '💧', 8, 'The tomatoes say thank you.', 'bubbles'],
    ['Pull a weed', '🌿', 8, 'Roots and all.'],
    ['Pick a cherry tomato', '🍅', 8, 'Warm from the sun. Delicious.'],
    ['Check on the pumpkins', '🎃', 8, 'One is already bigger than your head.']] },
  library: { where: 'at the little library in front of Great Oaks Elementary', list: [
    ['Borrow a book', '📚', 0, 'You pick a book about Texas bats.'],
    ['Leave a book for a friend', '📗', 0, 'Somebody is going to love this one.']] },
  crossing: { where: 'at the crosswalk in front of Great Oaks Elementary', list: [
    ['Be the crossing guard', '🛑', 6, 'You hold up the sign and everyone crosses safely.'],
    ['Wave to the car line', '👋', 6, 'The whole pickup line waves back.']] },
  recess: { where: 'on the field at Great Oaks Elementary', list: [
    ['Play tag', '🏃', 16, 'You are it! No, wait… now they are it.'],
    ['Run a lap of the track', '👟', 14, 'Once round the field. Not even out of breath.'],
    ['Play red light, green light', '🚦', 0, 'Green light… RED LIGHT! You froze just in time.'],
    ['Play kickball', '⚽', 7, 'A big kick, and you make it all the way home.']] },
  backyard: { where: 'by the backyard pool on Marsala Springs Drive', list: [
    ['Lounge by the pool', '😎', 13, 'Sunglasses on. This is the life.'],
    ['Have a pool party', '🎉', 5, 'Music, snacks and a giant flamingo float.'],
    ['Put on sunscreen', '🧴', 6, 'Nose, ears, shoulders. Ready to swim!'],
    ['Play sharks and minnows', '🦈', 16, 'Swim, little minnow, swim!']] },
  // ----- zones: where you are standing -----
  swim: { where: 'swimming in the lake or creek', list: [
    ['Float on your back', '🛟', 13, 'Just you, the sky and a dragonfly.'],
    ['Do a handstand', '🙃', 15, 'Feet in the air! Ten out of ten.'],
    ['Blow bubbles underwater', '🫧', 2, 'Blub blub blub.', 'bubbles'],
    ['Splash!', '💦', 14, 'The ducks are not impressed.', 'splash']] },
  dive: { where: 'diving in the lake with the diving gear', list: [
    ['Look for treasure', '🪙', 0, 'A shiny old coin in the sand! You leave it for the next diver.'],
    ['Follow a fish', '🐟', 0, 'A golden sunfish will swim with you until you surface!', 'sunfish'],
    ['Touch the bottom', '🖐️', 0, 'Soft, squishy sand. A crawdad scoots away backwards.'],
    ['Say hello to a turtle', '🐢', 6, 'The turtle blinks slowly. That means hello.'],
    ['Blow a bubble ring', '🫧', 0, 'A wobbly ring of bubbles floats up to the top.', 'bubbles'],
    ['Do an underwater somersault', '🤸', 17, 'Round you go. Which way is up?']] },
  pool: { where: 'in a swimming pool', list: [
    ['Cannonball!', '💥', 16, 'Biggest splash of the summer.', 'splash'],
    ['Play Marco Polo', '🙈', 12, 'Marco… Polo!'],
    ['Dive for rings', '💍', 15, 'You got all four rings in one breath.'],
    ['Float on a noodle', '🌭', 13, 'So relaxing.']] },
  dock: { where: 'on the fishing dock', list: [
    ['Dangle your feet', '🦶', 3, 'The water is nice and cool.'],
    ['Look for fish', '🐟', 8, 'A big bass is hiding in the shade under the dock.'],
    ['Wave at the kayaks', '🛶', 6, 'Ahoy there!']] },
  play: { where: 'at a playground', list: [
    ['Play tag', '🏃', 16, 'Tag, you are it!'],
    ['Play hopscotch', '🔢', 16, 'One foot, two feet, one foot, turn around.'],
    ['Cross the monkey bars', '🐒', 7, 'All the way across without dropping.'],
    ['Play the floor is lava', '🌋', 16, 'Quick, get on the wood chips. No, wait.']] },
  ball: { where: 'on a baseball field', list: [
    ['Hit a home run', '⚾', 7, 'Crack! It is going, going, gone.'],
    ['Run the bases', '🏃', 16, 'First, second, third and… safe at home!'],
    ['Catch a fly ball', '🧤', 7, 'Got it! Right in the glove.']] },
  track: { where: 'on a running track', list: [
    ['Run a lap', '🏅', 16, 'One lap done. A new personal best.'],
    ['Do the long jump', '🦘', 16, 'A giant leap into the sand.']] },
  golf: { where: 'on the golf course', list: [
    ['Putt', '⛳', 8, 'It rolls… and rolls… and drops in.'],
    ['Hit a drive', '🏌️', 7, 'Straight down the middle of the fairway.'],
    ['Find a lost golf ball', '🔎', 8, 'There is one hiding in the long grass.']] },
  shore: { where: 'standing by the water', list: [
    ['Skip a stone', '🪨', 6, 'One, two, three, four skips!', 'plop'],
    ['Sail a toy boat', '⛵', 8, 'The breeze carries it along the shore.'],
    ['Look for tadpoles', '🐸', 8, 'Dozens of them, wiggling in the shallows.'],
    ['Dip your toes', '🦶', 3, 'Brrr. Then aaah.'],
    ['Build a sandcastle', '🏰', 8, 'With a moat and a stick for a flag.']] },
  woods: { where: 'in the woods', list: [
    ['Climb a tree', '🌳', 7, 'You can see the whole greenbelt from here.'],
    ['Hug a tree', '🤗', 0, 'This live oak is older than your grandparents.'],
    ['Collect pecans', '🌰', 8, 'A whole pocketful. Leave some for the squirrels.'],
    ['Build a stick fort', '🛖', 8, 'Room for you and two friends.'],
    ['Listen for owls', '🦉', 0, 'Who? Who-who?']] },
  park: { where: 'on the grass in a park', list: [
    ['Do a cartwheel', '🤸', 17, 'Hands down, feet over. Ta-da!'],
    ['Make a daisy chain', '🌼', 3, 'Long enough for a crown.'],
    ['Roll down the hill', '🙃', 13, 'Dizzy and covered in grass. Perfect.'],
    ['Find a four-leaf clover', '🍀', 8, 'One, two, three… four leaves! Lucky you.'],
    ['Watch the clouds roll by', '☁️', 13, 'That one is a turtle. Definitely a turtle.']] },
  // ----- tricks: tap the named trick while riding -----
  bike: { where: 'riding a bike (tap the trick button)', list: [['Ring the bell', '🔔', 9, 'Ding ding!', 'bell'], ['Pop a wheelie', '🚲', 9, 'Front wheel up!']] },
  scooter: { where: 'riding a scooter (tap the trick button)', list: [['Bunny hop', '🐇', 0, 'Both wheels off the ground.'], ['Tailwhip', '🛴', 12, 'The deck spins all the way round.']] },
  board: { where: 'riding a skateboard (tap the trick button)', list: [['Ollie', '🛹', 0, 'Pop! Clean landing.'], ['Kickflip', '🛹', 12, 'The board flips and you stick it.']] },
  cart: { where: 'driving a golf cart (tap the trick button)', list: [['Honk the cart', '📯', 9, 'Meep meep!', 'horn'], ['Flash the lights', '💡', 9, 'Blink, blink.']] },
  kayak: { where: 'paddling a kayak (tap the trick button)', list: [['Splash your paddle', '💦', 10, 'Splash!', 'splash'], ['Spin the kayak', '🌀', 10, 'A full circle on the spot.']] },
  car: { where: 'driving a car (tap the trick button)', list: [['Honk the horn', '📯', 9, 'Beep beep!', 'horn'], ['Do a light show', '✨', 9, 'The headlights dance to the music.'], ['Open the frunk', '🧳', 9, 'A trunk at the front! Room for the picnic.'], ['Turn on camp mode', '⛺', 9, 'Seats back, stars on the big screen.']] },
  cab: { where: 'riding in a Cybercab', list: [['Take a Cybercab ride', '🚕', 3, 'It drove itself the whole way.'], ['Pop ten stars', '⭐', 3, 'Star popper!'], ['Match all the pairs', '🃏', 3, 'What a memory!'], ['Play the whole tune', '🎹', 3, 'You have a great ear.'], ['Play the cab music', '🎵', 3, 'The cab plays you a little tune.'], ['Change the cab lights', '🌈', 3, 'A new colour glows under the cab.']] },
  // ----- inside buildings (see indoor.js) -----
  in_shop: { where: 'inside the grocery store', list: [['Finish a shopping list', '🛒', 7, 'Everything on the list, paid and bagged!']] },
  in_fruit: { where: 'at the fruit stand in the grocery store', list: [
    ['Weigh the apples', '⚖️', 0, 'One pound exactly. Good guess!'],
    ['Smell the peaches', '🍑', 0, 'Mmm, Hill Country peaches.'],
    ['Pick the biggest watermelon', '🍉', 8, 'Knock, knock… sounds ripe.']] },
  in_bakery: { where: 'at the bakery in the grocery store', list: [
    ['Watch the tortillas', '🫓', 0, 'They puff up and roll off the machine, still warm.'],
    ['Decorate a cupcake', '🧁', 0, 'Blue icing and far too many sprinkles.'],
    ['Smell the fresh bread', '🍞', 0, 'The whole corner smells like toast.']] },
  in_flowers: { where: 'at the flowers in the grocery store', list: [
    ['Pick a bouquet', '💐', 0, 'Sunflowers for the kitchen table.'],
    ['Smell the roses', '🌹', 8, 'Careful, that one tickles your nose.']] },
  in_pole: { where: 'inside a fire station', list: [['Slide down the fire pole', '🚒', 0, 'Whoosh! Down in two seconds.']] },
  in_gear: { where: 'at the gear rack in a fire station', list: [
    ['Put on the big boots', '🥾', 16, 'Clomp, clomp, clomp.'],
    ['Try the heavy coat', '🧥', 0, 'The sleeves reach your knees.'],
    ['Hang the gear back up', '🪝', 0, 'Ready for the next call.']] },
  in_firebell: { where: 'at the alarm bell in a fire station', list: [['Ring the alarm bell', '🔔', 6, 'Ding ding ding! Only a drill.', 'bell']] },
  in_bunk: { where: 'at the bunk beds in a fire station', list: [
    ['Take a quick nap', '😴', 13, 'Firefighters sleep here between calls.'],
    ['Make the bed', '🛏️', 8, 'Corners tucked in tight.']] },
  in_firekitchen: { where: 'in a fire station kitchen', list: [
    ['Stir the chili', '🍲', 0, 'A big pot for the whole crew.'],
    ['Set the long table', '🍽️', 8, 'A place for everybody.']] },
  in_board: { where: 'at the whiteboard in a school', list: [
    ['Draw on the whiteboard', '🖍️', 6, 'A longhorn with a party hat.'],
    ['Solve a sum', '➕', 0, 'You brought the ducklings together!', 'sum'],
    ['Write your name', '✏️', 6, 'In your very best letters.']] },
  in_library: { where: 'in a school library', list: [
    ['Read a picture book', '📖', 3, 'The one about the armadillo who learns to swim.'],
    ['Find a book about bats', '🦇', 0, 'Austin has a million and a half of them!'],
    ['Read a pond story', '🦆', 3, 'Two little groups make one big pond family.', 'story'],
    ['Whisper very quietly', '🤫', 0, 'Shhh… people are reading.']] },
  in_gym: { where: 'in a school gym', list: [
    ['Shoot a basket', '🏀', 16, 'Swish! Nothing but net.'],
    ['Do jumping jacks', '🤸', 14, 'Ten, eleven, twelve…'],
    ['Do a cartwheel on the mat', '🤸', 17, 'Legs nearly straight.']] },
  in_music: { where: 'in a school music corner', list: [['Play the xylophone', '🎵', 0, 'You played a rainbow.']] },
  in_pingpong: { where: 'at the ping-pong table in a community center', list: [
    ['Play ping-pong', '🏓', 6, 'Ping, pong, ping, pong… point!'],
    ['Serve a spinner', '🌀', 6, 'It curved right off the table.']] },
  in_craft: { where: 'at the craft table in a community center', list: [
    ['Paint a picture', '🎨', 0, 'The lake at sunset, with ducks.'],
    ['Fold a paper airplane', '✈️', 6, 'It flies the whole length of the room.'],
    ['String a bead bracelet', '📿', 0, 'Blue, yellow, blue, yellow.']] },
  in_court: { where: 'on the court in a community center', list: [
    ['Shoot hoops', '🏀', 16, 'It rolled around the rim… and in!'],
    ['Dribble down the court', '⛹️', 16, 'Bounce, bounce, bounce.']] },
  in_notice: { where: 'at the notice board in a community center', list: [['Read the notice board', '📌', 0, 'Movie night on Friday. Bring a blanket!']] },
  in_stage: { where: 'at the stage in a community center', list: [
    ['Sing on the stage', '🎤', 5, 'The whole room claps along.'],
    ['Take a bow', '🙇', 8, 'Thank you, thank you!']] },
  in_pizza: { where: 'at the pizza counter in a restaurant', list: [
    ['Roll the dough', '🫓', 8, 'Round… well, round enough.'],
    ['Spread the sauce', '🍅', 0, 'Right to the edges.'],
    ['Sprinkle the cheese', '🧀', 6, 'Extra, obviously.'],
    ['Bake your pizza', '🍕', 7, 'Out of the oven and bubbling. Yours!']] },
  in_icecream: { where: 'at the ice cream machine in a restaurant', list: [
    ['Swirl a cone', '🍦', 0, 'A very tall swirl. Very wobbly.'],
    ['Add sprinkles', '🌈', 6, 'Every colour there is.']] },
  in_jukebox: { where: 'at the jukebox in a restaurant', list: [
    ['Play a song on the jukebox', '🎶', 0, 'Good choice!'],
    ['Dance to the jukebox', '💃', 5, 'You have got the moves.']] },
  trolley: { where: 'pushing a shopping cart (tap the trick button)', list: [['Hop on the back', '🛒', 16, 'Wheee, coasting!'], ['Spin the cart', '🌀', 12, 'One squeaky wheel, as always.']] },
};
// Things from the backpack (see ITEMS in game.js). They count towards the total too.
export const TOOLS = ['Draw with chalk', 'Take a photo', 'Water the plants', 'Look closely', 'Play a tune', 'Jump rope', 'Throw the plane', 'Do a yo-yo trick'];
export const ALL = Object.entries(THINGS).flatMap(([k, g]) => g.list.map(t => ({ k, t })));
// The same activity can appear at several spots. Saves count its label once.
// Keep ALL in its original order because online players exchange those indexes.
export const HINTS = [...new Map([
  ...ALL.map(({ k, t }) => [t[0], THINGS[k].where]),
  ...TOOLS.map(label => [label, 'in your backpack']),
])];
export const TOTAL = HINTS.length;
export const thingsDone = journal => HINTS.filter(([label]) => journal['✅ ' + label]).length;
