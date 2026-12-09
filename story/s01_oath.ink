// Scene 1: the morning of the inauguration. DRAFT for co-writing.
// Plays on the first visit to the desk (week 0).

Rain threatened all night, then thought better of it. From the eighth floor of the Mayflower the crowds are already moving down Connecticut Avenue toward the Capitol: gray coats, gray hats, very quiet. # location: The Mayflower Hotel, Washington # time: March 4, 1933 · 9:40 in the morning

Harriet is doing his tie for the second time. In twenty-two years of marriage she has never once let him do it himself.

HARRIET: The governor of New York closed every bank in the state at four o'clock this morning. Illinois followed at five. Half the people in that crowd have no money in their pockets, Eli. They want to know what you mean to do.

ELI: I mean to tell them the truth.

HARRIET: Which part of it?

He has three drafts of the address in his coat. He has read all three aloud to her, to the mirror, and once, at two in the morning, to the night clerk, who said the second one made him want to enlist.

* [Steady them. "This country has been sick before, and it got up out of bed."]
    ~ address_tone = "steady"
    ~ shock("middle_class", 0.03)
    ~ shock("business", 0.02)
    ~ lean("econ", 0.03)
    ELI: They're frightened, Hattie. A frightened man doesn't need a sermon. He needs somebody to tell him the floor will hold.
    HARRIET: And will it?
    ELI: It will if enough of them stand on it at once.
    She doesn't answer, which with Harriet is a kind of answer.
* [Declare war on the Depression, and ask for the powers of a wartime President.]
    ~ address_tone = "war"
    ~ shock("workers", 0.03)
    ~ shock("farmers", 0.02)
    ~ shock("business", -0.02)
    ~ escalate(0.02)
    ~ lean("econ", -0.05)
    ~ capital(3)
    ELI: We won the war because nobody stopped to ask whether winning it was constitutional. I'll ask Congress for the same powers I'd have if an army had landed in Ohio. Because one has. It just doesn't wear uniforms.
    HARRIET: There are men in that crowd who would like a President with wartime powers a good deal more than they ought to.
    ELI: Then it's a mercy it's me.
    HARRIET: It's me I'm thinking of. I'm the one who has to live with you.
* [Name the bankers who brought the country to this.]
    ~ address_tone = "bankers"
    ~ shock("workers", 0.04)
    ~ shock("farmers", 0.03)
    ~ shock("business", -0.05)
    ~ faction("old_guard", -0.05)
    ~ lean("econ", -0.08)
    ~ marriage += 1
    ELI: My father lost the harness shop in 'ninety-three because a bank in Cleveland called a note it had no business calling. I've waited forty years to say so in front of a crowd.
    HARRIET: Now you're giving my speech.
    ELI: I'm stealing it. You wrote it in 1911, on the back of a menu.
    She laughs, for the first time in a week, and fixes the tie a third time.
-

The outgoing President rides beside him to the Capitol and does not say one word the whole way. Eli tries the weather, the crowd, and the Cincinnati ball club, and then gives up and waves out of the window for both of them.

At noon he puts his hand on his mother's Bible, the one with the pressed violets in Ruth, and swears to preserve, protect and defend.

{
- address_tone == "steady":
    The crowd listens the way people listen in a sickroom. When he finishes there is a long pause, and then a sound like rain beginning.
    ~ news("The new President tells a hushed crowd that the country will come through, and asks for its patience and its courage.", "VANCE: 'THE FLOOR WILL HOLD'")
- address_tone == "war":
    When he asks for the powers of a President at war, the crowd roars as though he had promised them a victory. On the platform behind him, two Southern senators exchange a long look.
    ~ news("The new President asks Congress for 'the powers I would have if an army had landed on our shores', and the crowd cheers him for a full minute.", "VANCE ASKS FOR WAR POWERS AGAINST DEPRESSION")
- else:
    When he names the money-lenders, a man near the front throws his hat in the air, and then a thousand more do. On the platform, the bankers' senators keep their hands in their laps.
    ~ news("The new President blames 'the bond-sellers and the margin men' for the collapse, to the loudest cheers of the day.", "VANCE ASSAILS BANKERS IN INAUGURAL")
}

Harriet is waiting in the car. She takes his hand without looking at him.

HARRIET: Well, Mr. President. Now you have to do it.

-> END
