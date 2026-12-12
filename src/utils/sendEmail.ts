interface SendEmailOptions {
    to : string;
    subject : string;
    html : string;
}

const sendEmail = async ({to, subject , html} : SendEmailOptions) : Promise<void> =>{
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL;
    const senderName = process.env.BREVO_SENDER_NAME || "Job Portal";

    if(!apiKey){
        throw new Error("Brevo api key is not defined in .env")
    }
    if(!senderEmail){
        throw new Error("Brevo sender email is not defined in .env")
    }
    const response = await fetch("https://api.brevo.com/v3/smtp/email",{
        method : "POST",
        headers :{
            accept : "application/json",
            "api-key" : apiKey,
            "content-type" : "application/json"
        },
        body : JSON.stringify({
            sender : {name : senderName , email : senderEmail},
            to : [{email : to}],
            subject,
            htmlContent : html,
        }),
    });
    if(!response.ok){
        const errorText = await response.text()
        throw new Error(`Brevo email failed (${response.status}) : ${errorText}`)
    }
}
export default sendEmail