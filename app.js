const express = require('express')
const app = express()
const port = 3000
const userModel = require("./models/user")
const postModel = require("./models/post")
const cookieParser = require('cookie-parser')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const upload = require('./config/multerconfig')


app.set('view engine', 'ejs')
app.use(express.json())
app.use(express.urlencoded({extended: true}))
app.use(cookieParser())
app.use(express.static('public'));


// register -> get

app.get('/', (req, res) => {
  res.render('index.ejs')
})


//register -> post

app.post('/register', async (req, res) => {
    let {email, password, name, age, username} = req.body;
    let user = await userModel.findOne({email: email })
    if(user) return res.status(500).send("User already registered")


    bcrypt.genSalt(10,(err, salt) => {
        bcrypt.hash(password, salt, async (err, hash)=>{
            let createdUser = await userModel.create({
                username,
                email,
                name,
                age,
                password : hash
            })

            let token = jwt.sign(
                { email: createdUser.email, userid: createdUser._id },
                    "shhhhh"
            )
            res.cookie("token", token)
            res.redirect("/profile")
        })
    })
    
})

//login -> get

app.get('/login', (req, res) =>{
    res.render("login.ejs")
})

//login -> post

app.post('/login', async (req, res) => {
  let { email, password } = req.body;

  let user = await userModel.findOne({ email });
  if (!user) {
  return res.render('login', {
    error: "Invalid email or password"
  });
}
  bcrypt.compare(password, user.password, (err, result) => {
    if (!result){
        return res.redirect('/login');
    }
    let token = jwt.sign(
      { email: user.email, userid: user._id },
      "shhhhh"
    );

    res.cookie("token", token);
    res.redirect('/profile');
  });
});



//profile

app.get('/profile', isLoggedIn, async (req,res)=>{
    let user = await userModel.findOne({email: req.user.email}).populate("posts")
    console.log(user.posts);

    res.render('profile.ejs', {user})
})

//like

app.get('/like/:id', isLoggedIn, async (req, res) => {
    let post = await postModel.findById(req.params.id);

    if (!post) {
        return res.status(404).send("Post not found");
    }

    const userId = req.user.userid.toString();

    if (!post.likes.includes(userId)) {
        post.likes.push(userId);
    } else {
        post.likes.pull(userId);
    }

    await post.save();
    res.redirect('/profile');
});


//logout


app.get('/logout', (req,res)=>{
    res.cookie("token", "")
    res.redirect('/login')
})

//post

app.post('/post', isLoggedIn, async (req, res) => {
    let user = await userModel.findOne({ email: req.user.email });

   

    let post = await postModel.create({
        user: user._id,
        content: req.body.content   
    });

    user.posts.push(post._id);
    await user.save();



    res.redirect("/profile");
});


//edit

app.get('/edit/:id', isLoggedIn, async (req,res)=>{
    let post = await postModel.findById(req.params.id);
    let user = await userModel.findById(req.user.userid);
    res.render("edit.ejs", {post, user})

})

app.post('/update/:id', isLoggedIn, async (req,res)=>{
    let post = await postModel.findOneAndUpdate({_id: req.params._id}, { content : req.body.content}, { new: true });
    console.log(req.body)
    res.redirect("/profile")
    

})


//upload picture

app.get('/profile/upload', isLoggedIn,  (req,res)=>{
    res.render("profileupload.ejs")

})

app.post('/upload', isLoggedIn, upload.single('image'),isLoggedIn,  async (req,res)=>{
    let user  = await userModel.findOne({email : req.user.email})
    user.image = req.file.filename
    await user.save()
    res.redirect('/profile')

})

//middleware

function isLoggedIn(req, res, next) {
    const token = req.cookies.token;

    if (!token) {
        return res.redirect("/login");
    }

    try {
        const data = jwt.verify(token, "shhhhh");
        req.user = data;
        next();
    } catch (err) {
        return res.status(401).send("Invalid token");
    }
}



app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})
