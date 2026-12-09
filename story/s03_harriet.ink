// Scene: Harriet's terms. DRAFT for co-writing.
// Plays in the first week, at breakfast in the family quarters.
// Sets harriet_role: "eyes" (she travels as his eyes and ears), "hostess" (the traditional part), "office" (a real post).

The family quarters were furnished by someone who expected the President to be eighty years old and in no hurry. Harriet has already moved the desk under the window, taken down two oil paintings of horses, and put her own typewriter where a fern used to be. # location: The family quarters, the White House # time: March 11, 1933 · 7:00 in the morning

She has a list. She has always had a list.

HARRIET: The ushers tell me the President's wife receives callers on Tuesdays and Thursdays, gives a garden party in May, and pours at the diplomatic reception. Mrs. Halloran from the Women's Division has sent me a book on the subject. It has a chapter on gloves.

ELI: You'll be very good at gloves.

HARRIET: I will be very good at whatever I decide to do, Eli. That's why I'm asking you now, before anyone else decides for me.

{eli_doubt > 3:
    He knows what she is really asking. Last night, after the Cabinet, he sat on the edge of the bed for an hour without undressing, and she sat beside him and did not say anything, which is the kindest thing anyone has done for him in a month.
}

She puts down the list.

HARRIET: In Ohio I ran your campaigns, I read your mail, and I went to the places you couldn't. The mine towns. The Negro churches in Columbus. The women's clubs you thought were all bridge parties. I want to keep doing that. Only now the state is forty-eight states.

* [Be my eyes, then. Go where I can't, and tell me what you see.]
    ~ harriet_role = "eyes"
    ~ harriet_voice += 2
    ~ marriage += 1
    ~ shock("workers", 0.02)
    ~ shock("black_americans", 0.03)
    ~ shock("southern_whites", -0.01)
    ELI: Go. Take a stenographer and a Secret Service man and anything else you want. I can't see the country from this house. They've built it so you can't.
    HARRIET: The Southern senators will say I'm meddling.
    ELI: The Southern senators say I'm meddling. You'll be in good company.
    She kisses the top of his head on her way out, which she has not done since 1920.
* [I need you here, Hattie. This house is a fortress, and you're the only one in it I trust.]
    ~ harriet_role = "hostess"
    ~ harriet_voice -= 1
    ~ marriage -= 2
    ~ shock("southern_whites", 0.01)
    ~ shock("middle_class", 0.01)
    ~ faction("bourbon", 0.02)
    ELI: Every man who walks through that door wants something. I need someone at the dinner table who can tell me what. You always could.
    HARRIET: So I'm to pour the tea and listen.
    ELI: You're to pour the tea and listen better than anyone in Washington.
    She folds the list in half, and then in half again, and puts it in her pocket. She does not throw it away. He notices that.
* [Take a real post. The relief program needs someone the governors can't bully.]
    ~ harriet_role = "office"
    ~ harriet_voice += 3
    ~ marriage += 2
    ~ capital(-4)
    ~ shock("workers", 0.03)
    ~ shock("business", -0.02)
    ~ faction("bourbon", -0.03)
    ~ faction("old_guard", -0.03)
    ~ news("The President's wife will serve, unpaid, as adviser to the federal relief effort, the first wife of a President to hold a public post.", "MRS. VANCE TO ADVISE ON RELIEF")
    ELI: Not a salary, mind. They'd impeach us both. But an office, a desk, and the right to walk into any relief office in the country and ask to see the books.
    HARRIET: The papers will call it nepotism.
    ELI: The papers called me a harness-maker's boy for thirty years. I outlived it. So will you.
    For a moment she looks as if she might cry, and then she picks up her list and starts crossing things off.
-

{
- harriet_role == "hostess":
    After she leaves, the ushers bring up the morning papers. He reads the same paragraph about wheat four times.
    ~ eli_doubt += 1
- else:
    After she leaves, he finds that she has typed out a list for him too. At the top it says: THINGS THE PRESIDENT IS NOT TO WORRY ABOUT. The page is otherwise blank.
}

-> END
