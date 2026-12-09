// Scene: Harriet comes back from the coal country. DRAFT for co-writing.
// Plays in the summer of 1933 (from week 16), whatever role she took.

{harriet_role == "hostess":
    -> dinner
- else:
    -> report
}

= report
She comes back from the West Virginia and Kentucky coal fields on a night train with a cold, a notebook full of shorthand, and coal dust in the seams of her good gray suit. She will not let the maid brush it. # location: The President's study # time: Summer 1933 · late evening

HARRIET: Eli. In Scotts Run the children are eating weeds. Not as a figure of speech. I watched a woman boil dandelion and pokeweed for supper and call it greens so the little ones wouldn't know.

She tells him about the company houses with no glass in the windows, and the company store that charges a family a dollar for what costs sixty cents in town, and the company guards who followed her car for forty miles.

HARRIET: The operators say the union is finished. The miners say they'll strike in September whether the union tells them to or not. They want to know whose side the President is on. I told them I'd ask.

{jobless() > 22:
    He has spent the week with the jobless figures. {jobless()} percent. He has stopped saying the number out loud.
}

* [Tell them I'm on their side. Out loud, in public.]
    ~ shock("workers", 0.05)
    ~ shock("business", -0.04)
    ~ movement("mv_labor", 0.1)
    ~ movement("mv_business", -0.08)
    ~ lean("econ", -0.05)
    ~ harriet_voice += 1
    ~ marriage += 1
    ~ news("The President's wife, back from the coal fields, says children in the mine camps 'are eating weeds', and the White House says the President 'shares every word of her report'.", "FIRST LADY: MINERS' CHILDREN EAT WEEDS")
    ELI: Write it up. Every word. We'll give it to the papers on Monday, and I'll say I stand behind it on Tuesday.
    HARRIET: The operators' senators will never forgive you.
    ELI: They never forgave me for being born. It's a little late to start worrying.
* [I'll send the Labor Department in quietly. No speeches yet.]
    ~ loyalty("labor", 0.06)
    ~ setflag("laborMilitancy", -0.05)
    ~ shock("workers", 0.02)
    ~ marriage -= 1
    ELI: If I say it from this desk, it's a war, and I'm not ready for a war with the coal operators and the Senate in the same summer. I'll have Adelaide Thornquist's people in Scotts Run by the end of the month. Food first. Speeches later.
    HARRIET: You always say later.
    ELI: And I nearly always mean it.
    She looks at him a long time. Then she goes to bed without saying good night, which in twenty-two years she has done perhaps three times.
* [You've done enough, Hattie. Let the department handle it from here.]
    ~ harriet_voice -= 2
    ~ marriage -= 2
    ~ shock("workers", -0.01)
    ~ shock("business", 0.02)
    ELI: You've been on a train for a week. You're sick, and you're angry, and you're right. But I can't run the coal business from the family quarters.
    HARRIET: Nobody is asking you to run it. They're asking you to look at it.
    She takes the notebook with her when she goes. He never sees it again.
-
-> END

= dinner
The state dinner for the Ohio delegation runs late. Harriet has seated the senior senator from Ohio between a coal operator from Pittsburgh and the widow of a miner killed in the Lick Run fire, and the senator has been sweating since the soup. # location: The State Dining Room # time: Summer 1933 · late evening

Afterward, in the elevator, she does not look at him.

HARRIET: You asked me to listen. So I listened. The operator told the senator the union is finished and the government should keep out of it. The widow told me her boy goes down the same mine in the morning. He's fourteen.

* [Then we'll do something about it.]
    ~ shock("workers", 0.03)
    ~ movement("mv_labor", 0.05)
    ~ harriet_voice += 2
    ~ marriage += 2
    ELI: Have her to the study tomorrow. The widow, not the operator. I want to hear it myself.
    HARRIET: She won't come. She doesn't have the train fare home.
    ELI: Then I'll pay it, and you'll stop looking at me like that.
    She very nearly smiles.
* [That was a cruel seating plan, Hattie.]
    ~ marriage -= 2
    ~ faction("regular_d", 0.02)
    ~ eli_doubt += 1
    HARRIET: It was an honest one. I thought you wanted honest.
    The elevator reaches the second floor, and she gets out first.
-
-> END
