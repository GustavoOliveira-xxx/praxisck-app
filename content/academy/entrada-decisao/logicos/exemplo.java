import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Idade: ");
        int idade = sc.nextInt();
        System.out.print("Tem carteira? (s/n) ");
        boolean temCarteira = sc.next().equals("s");

        boolean maior = idade >= 18;
        if (maior && temCarteira) {
            System.out.println("Pode dirigir.");
        } else if (maior || temCarteira) {
            System.out.println("Ainda falta uma condição.");
        } else {
            System.out.println("Não pode dirigir.");
        }

        boolean meiaEntrada = idade < 18 || idade >= 60;
        System.out.println("Meia-entrada no cinema: " + meiaEntrada);
        System.out.println("Paga inteira: " + !meiaEntrada);
    }
}
